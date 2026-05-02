import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertIcon,
  Box,
  Button,
  Card,
  CardBody,
  Divider,
  Flex,
  Heading,
  HStack,
  IconButton,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Text,
  Textarea,
  Tooltip,
  VStack,
  Badge,
  Stack,
} from '@chakra-ui/react';
import type { Annotation, ExplainPortMessage, ExplainResponseMessage } from '../shared/types';
import { getContextSnippet } from './getContextSnippet';
import {
  removeCompanionHighlight,
  scrollToCompanionId,
  wrapSelectionWithId,
} from './wrapSelection';
import { IconBook, IconChevronLeft, IconPencil, IconQuote, IconSparkles, IconTrash } from './icons';

function normalizeUrl(href: string): string {
  try {
    const u = new URL(href);
    u.hash = '';
    return u.href;
  } catch {
    return href;
  }
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function aiBadgeScheme(status: string | null): string {
  if (!status) return 'gray';
  if (status === 'available') return 'green';
  if (status === 'downloadable' || status === 'downloading') return 'orange';
  return 'gray';
}

export default function CompanionApp() {
  const [isOpen, setIsOpen] = useState(false);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [streaming, setStreaming] = useState<Record<string, string>>({});
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [toolbarRect, setToolbarRect] = useState<DOMRect | null>(null);
  const [toolbarVisible, setToolbarVisible] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);

  const portRef = useRef<chrome.runtime.Port | null>(null);
  const url = useMemo(() => normalizeUrl(window.location.href), []);

  const refreshAnnotations = useCallback(async () => {
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'GET_ANNOTATIONS',
        url,
      });
      if (res?.ok && Array.isArray(res.annotations)) {
        setAnnotations(res.annotations);
      }
    } catch {
      /* ignore */
    }
  }, [url]);

  useEffect(() => {
    void refreshAnnotations();
    chrome.runtime
      .sendMessage({ type: 'GET_AI_STATUS' })
      .then((r: { ok?: boolean; availability?: string }) => {
        if (r?.ok && typeof r.availability === 'string') setAiStatus(r.availability);
      })
      .catch(() => setAiStatus('unknown'));
  }, [refreshAnnotations]);

  const attachPort = useCallback(() => {
    const port = chrome.runtime.connect({ name: 'companion-explain' });
    port.onMessage.addListener((raw: ExplainResponseMessage) => {
      if (raw.type === 'chunk') {
        setStreaming((prev) => ({
          ...prev,
          [raw.annotationId]: (prev[raw.annotationId] ?? '') + raw.text,
        }));
      } else if (raw.type === 'error') {
        setLoadingIds((prev) => {
          const next = new Set(prev);
          next.delete(raw.annotationId);
          return next;
        });
        setStreaming((prev) => {
          const next = { ...prev };
          delete next[raw.annotationId];
          return next;
        });
        setAnnotations((prev) =>
          prev.map((a) =>
            a.id === raw.annotationId ? { ...a, explanation: raw.message, failed: true } : a,
          ),
        );
      } else if (raw.type === 'done') {
        setLoadingIds((prev) => {
          const next = new Set(prev);
          next.delete(raw.annotationId);
          return next;
        });
        setStreaming((prev) => {
          const next = { ...prev };
          delete next[raw.annotationId];
          return next;
        });
        setAnnotations((prev) => {
          const others = prev.filter((a) => a.id !== raw.annotationId);
          const added: Annotation = {
            ...raw.annotation,
            failed: undefined,
          };
          return [...others, added].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          );
        });
      }
    });
    port.onDisconnect.addListener(() => {
      portRef.current = null;
    });
    portRef.current = port;
    return port;
  }, []);

  useEffect(() => {
    attachPort();
    return () => {
      portRef.current?.disconnect();
      portRef.current = null;
    };
  }, [attachPort]);

  const updateToolbarFromSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setToolbarVisible(false);
      setToolbarRect(null);
      return;
    }
    const range = sel.getRangeAt(0);
    const text = range.cloneContents().textContent?.trim() ?? '';
    if (!text || text.length < 2) {
      setToolbarVisible(false);
      setToolbarRect(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setToolbarVisible(false);
      setToolbarRect(null);
      return;
    }
    setToolbarRect(rect);
    setToolbarVisible(true);
  }, []);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(t);
      t = setTimeout(() => updateToolbarFromSelection(), 80);
    };
    document.addEventListener('mouseup', schedule);
    document.addEventListener('keyup', schedule);
    document.addEventListener('selectionchange', schedule);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mouseup', schedule);
      document.removeEventListener('keyup', schedule);
      document.removeEventListener('selectionchange', schedule);
    };
  }, [updateToolbarFromSelection]);

  const handleExplain = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0).cloneRange();
    const contextSnippet = getContextSnippet(range);
    const annotationId = crypto.randomUUID();
    const wrapped = wrapSelectionWithId(annotationId);
    if (!wrapped) return;
    const msg: ExplainPortMessage = {
      type: 'explain',
      annotationId,
      quote: wrapped.quote,
      url,
      pageTitle: document.title || url,
      contextSnippet,
    };

    setToolbarVisible(false);
    setToolbarRect(null);
    setLoadingIds((prev) => new Set(prev).add(annotationId));
    setStreaming((prev) => ({ ...prev, [annotationId]: '' }));
    setAnnotations((prev) => [
      ...prev,
      {
        id: annotationId,
        url,
        createdAt: new Date().toISOString(),
        quote: wrapped.quote,
        explanation: '',
        failed: undefined,
      },
    ]);
    setIsOpen(true);

    let port = portRef.current;
    if (!port) port = attachPort();
    try {
      port.postMessage(msg);
    } catch {
      port = attachPort();
      port.postMessage(msg);
    }
  }, [attachPort, url]);

  const confirmDelete = useCallback(async () => {
    if (!deleteId) return;
    const id = deleteId;
    setDeleteId(null);
    removeCompanionHighlight(id);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    try {
      await chrome.runtime.sendMessage({
        type: 'DELETE_ANNOTATION',
        url,
        annotationId: id,
      });
    } catch {
      /* Note may never have been persisted (e.g. AI error). DOM + list already updated. */
    }
  }, [deleteId, url]);

  const openEdit = useCallback((row: Annotation) => {
    setEditingId(row.id);
    setEditDraft(row.explanation);
  }, []);

  const saveEdit = useCallback(async () => {
    if (!editingId) return;
    try {
      const res = (await chrome.runtime.sendMessage({
        type: 'UPDATE_ANNOTATION_EXPLANATION',
        url,
        annotationId: editingId,
        explanation: editDraft,
      })) as { ok?: boolean };
      if (res?.ok) {
        const now = new Date().toISOString();
        setAnnotations((prev) =>
          prev.map((a) =>
            a.id === editingId
              ? {
                  ...a,
                  explanation: editDraft.trim(),
                  lastEditedAt: now,
                  failed: undefined,
                }
              : a,
          ),
        );
        setEditingId(null);
      }
    } catch {
      /* ignore */
    }
  }, [editDraft, editingId, url]);

  const toolbarPosition = useMemo(() => {
    if (!toolbarRect) return { top: 0, left: 0 };
    const pad = 8;
    const width = 140;
    let left = toolbarRect.left + toolbarRect.width / 2 - width / 2 + window.scrollX;
    left = Math.max(pad + window.scrollX, Math.min(left, window.scrollX + window.innerWidth - width - pad));
    let top = toolbarRect.bottom + window.scrollY + pad;
    if (top + 52 > window.scrollY + window.innerHeight) {
      top = toolbarRect.top + window.scrollY - 48;
    }
    return { top, left };
  }, [toolbarRect]);

  const mergedRows = useMemo(() => {
    return annotations.map((a) => ({
      ...a,
      explanation: streaming[a.id] ?? a.explanation,
      isStreaming: loadingIds.has(a.id),
    }));
  }, [annotations, streaming, loadingIds]);

  const aiNeedsAttention = aiStatus && aiStatus !== 'available';

  return (
    <>
      {toolbarVisible && (
        <HStack
          position="fixed"
          top={`${toolbarPosition.top}px`}
          left={`${toolbarPosition.left}px`}
          zIndex={2147483647}
          spacing={3}
          px={3}
          py={2}
          bg="white"
          rounded="xl"
          borderWidth="1px"
          borderColor="brand.100"
          boxShadow="0 12px 40px rgba(79, 70, 229, 0.2), 0 4px 14px rgba(15, 23, 42, 0.08)"
          transition="box-shadow 0.2s ease"
          _hover={{
            boxShadow: '0 16px 48px rgba(79, 70, 229, 0.25), 0 6px 16px rgba(15, 23, 42, 0.1)',
          }}
        >
          <Button
            size="sm"
            colorScheme="brand"
            leftIcon={<IconSparkles boxSize="16px" />}
            onClick={handleExplain}
            px={4}
          >
            Explain
          </Button>
        </HStack>
      )}

      {isOpen && (
        <Box
          position="fixed"
          inset={0}
          bg="blackAlpha.400"
          backdropFilter="blur(6px)"
          sx={{ WebkitBackdropFilter: 'blur(6px)' }}
          zIndex={2147483645}
          onClick={() => setIsOpen(false)}
          aria-hidden
          transition="opacity 0.2s ease"
        />
      )}

      {!isOpen && (
        <Tooltip label="Open Companion" placement="left" hasArrow borderRadius="md">
          <Flex
            position="fixed"
            right={0}
            top="50%"
            transform="translateY(-50%)"
            zIndex={2147483646}
            align="stretch"
          >
            <IconButton
              aria-label="Open Companion panel"
              icon={<IconChevronLeft boxSize="22px" />}
              roundedLeft="xl"
              roundedRight={0}
              size="md"
              h="52px"
              w="40px"
              color="white"
              bgGradient="linear(to-b, brand.500, brand.700)"
              boxShadow="lg"
              _hover={{
                bgGradient: 'linear(to-b, brand.400, brand.600)',
                transform: 'translateY(-50%) scale(1.02)',
              }}
              _active={{ transform: 'translateY(-50%) scale(0.98)' }}
              transition="all 0.2s ease"
              onClick={() => setIsOpen(true)}
            />
          </Flex>
        </Tooltip>
      )}

      <Flex
        position="fixed"
        top={0}
        right={0}
        h="100vh"
        w="100%"
        maxW="420px"
        zIndex={2147483647}
        transform={isOpen ? 'translateX(0)' : 'translateX(100%)'}
        transition="transform 0.28s cubic-bezier(0.33, 1, 0.68, 1)"
        overflow="hidden"
        flexDirection="column"
        pointerEvents={isOpen ? 'auto' : 'none'}
        boxShadow={isOpen ? '2xl' : 'none'}
      >
        <Box
          bgGradient="linear(to-br, brand.600, purple.700)"
          color="white"
          pt={6}
          pb={5}
          px={5}
          flexShrink={0}
          borderBottomWidth="1px"
          borderColor="whiteAlpha.200"
        >
          <Flex align="flex-start" justify="space-between" gap={3}>
            <Stack spacing={1} align="flex-start">
              <Heading fontSize="xl" fontWeight="700" letterSpacing="-0.02em">
                Companion
              </Heading>
              <Text fontSize="sm" color="whiteAlpha.900" fontWeight="500" opacity={0.95}>
                Explain selections on this page
              </Text>
            </Stack>
            <IconButton
              aria-label="Close panel"
              icon={
                <Box as="span" fontSize="xl" lineHeight={1} fontWeight="300">
                  ×
                </Box>
              }
              variant="ghost"
              colorScheme="whiteAlpha"
              size="sm"
              rounded="full"
              onClick={() => setIsOpen(false)}
            />
          </Flex>
          <HStack mt={4} spacing={2} flexWrap="wrap">
            <Badge
              colorScheme={aiBadgeScheme(aiStatus)}
              variant="solid"
              px={2}
              py={0.5}
              rounded="full"
              fontSize="xs"
            >
              {aiStatus === 'available'
                ? 'On-device AI ready'
                : aiStatus === 'downloadable' || aiStatus === 'downloading'
                  ? 'Model preparing…'
                  : `AI: ${aiStatus ?? 'checking…'}`}
            </Badge>
            <Badge variant="subtle" colorScheme="whiteAlpha" rounded="full" px={2} py={0.5} fontSize="xs">
              Local storage only
            </Badge>
          </HStack>
        </Box>

        <Flex
          flex={1}
          direction="column"
          overflow="hidden"
          bgGradient="linear(to-b, gray.50, white)"
        >
          <Box px={5} pt={4} pb={2}>
            <Stack spacing={3}>
              <Text fontSize="sm" color="gray.600" lineHeight="tall">
                Drag to select text, then tap{' '}
                <Text as="span" fontWeight="semibold" color="brand.600">
                  Explain
                </Text>
                . Notes stay in this browser only.
              </Text>
              {aiNeedsAttention && (
                <Alert status="warning" variant="subtle" borderRadius="md" fontSize="sm" py={2}>
                  <AlertIcon />
                  {aiStatus === 'downloadable' || aiStatus === 'downloading'
                    ? 'Chrome may still be downloading the on-device model. Finish any browser prompts, then try Explain again.'
                    : 'On-device AI is not ready. Check chrome://flags or update Chrome (138+) if explanations never start.'}
                </Alert>
              )}
            </Stack>
          </Box>
          <Divider borderColor="gray.200" />
          <Box flex={1} overflowY="auto" px={4} py={4}>
            {mergedRows.length === 0 ? (
              <Flex
                direction="column"
                align="center"
                justify="center"
                py={12}
                px={6}
                textAlign="center"
                gap={4}
              >
                <Flex
                  align="center"
                  justify="center"
                  w={16}
                  h={16}
                  rounded="full"
                  bg="brand.50"
                  color="brand.500"
                >
                  <IconBook boxSize="32px" />
                </Flex>
                <Stack spacing={2} maxW="280px">
                  <Text fontWeight="semibold" color="gray.700">
                    Nothing saved for this page yet
                  </Text>
                  <Text fontSize="sm" color="gray.500">
                    Highlight a passage and choose Explain. You can edit or delete notes below anytime.
                  </Text>
                </Stack>
              </Flex>
            ) : (
              <VStack spacing={4} align="stretch" pb={10}>
                {mergedRows.map((row) => (
                  <Card
                    key={row.id}
                    variant="elevated"
                    size="sm"
                    overflow="hidden"
                    borderLeftWidth="4px"
                    borderLeftColor={row.failed ? 'red.400' : 'brand.400'}
                    bg="white"
                    shadow="sm"
                    transition="all 0.2s ease"
                    _hover={{
                      shadow: 'md',
                      borderLeftColor: row.failed ? 'red.500' : 'brand.500',
                      transform: 'translateY(-1px)',
                    }}
                  >
                    <CardBody p={4}>
                      <HStack justify="space-between" align="flex-start" mb={3} spacing={2}>
                        <HStack spacing={2} color="brand.600" flex={1} minW={0}>
                          <IconQuote boxSize="14px" mt={0.5} flexShrink={0} />
                          <Text fontSize="xs" fontWeight="bold" letterSpacing="wide" textTransform="uppercase">
                            Quote
                          </Text>
                        </HStack>
                        <HStack spacing={1} flexShrink={0} onClick={(e) => e.stopPropagation()}>
                          <Text fontSize="xs" color="gray.400">
                            {formatShortTime(row.createdAt)}
                          </Text>
                          {row.lastEditedAt && (
                            <Badge colorScheme="purple" variant="subtle" fontSize="0.6rem">
                              Edited
                            </Badge>
                          )}
                          <Tooltip label="Edit explanation" hasArrow>
                            <IconButton
                              aria-label="Edit explanation"
                              icon={<IconPencil boxSize="16px" />}
                              size="xs"
                              variant="ghost"
                              colorScheme="gray"
                              onClick={() => openEdit(row)}
                            />
                          </Tooltip>
                          <Tooltip label="Remove note" hasArrow>
                            <IconButton
                              aria-label="Delete annotation"
                              icon={<IconTrash boxSize="16px" />}
                              size="xs"
                              variant="ghost"
                              colorScheme="red"
                              onClick={() => setDeleteId(row.id)}
                            />
                          </Tooltip>
                        </HStack>
                      </HStack>
                      <Box
                        mb={4}
                        cursor="pointer"
                        onClick={() => scrollToCompanionId(row.id)}
                        rounded="md"
                        _hover={{ bg: 'gray.50' }}
                        px={1}
                        mx={-1}
                      >
                        <Text fontSize="sm" color="gray.700" fontStyle="italic" lineHeight="tall">
                          “{row.quote}”
                        </Text>
                        <Text fontSize="xs" color="gray.400" mt={1}>
                          Tap quote to scroll to highlight
                        </Text>
                      </Box>
                      <Divider mb={3} borderColor="gray.100" />
                      <Text fontSize="xs" fontWeight="bold" color="gray.500" letterSpacing="wide" mb={2}>
                        Explanation
                      </Text>
                      {row.failed ? (
                        <Alert status="error" variant="left-accent" borderRadius="md" fontSize="sm">
                          <AlertIcon />
                          <Box>
                            <Text fontWeight="semibold" mb={1}>
                              Could not generate
                            </Text>
                            <Text whiteSpace="pre-wrap">{row.explanation}</Text>
                          </Box>
                        </Alert>
                      ) : (
                        <Flex align="start" gap={3} minH="1.25rem">
                          {row.isStreaming && row.explanation === '' && (
                            <Spinner size="sm" mt={1} color="brand.500" thickness="3px" />
                          )}
                          <Text fontSize="sm" color="gray.700" whiteSpace="pre-wrap" lineHeight="tall">
                            {row.explanation || (row.isStreaming ? '…' : '')}
                          </Text>
                        </Flex>
                      )}
                    </CardBody>
                  </Card>
                ))}
              </VStack>
            )}
          </Box>
        </Flex>
      </Flex>

      <AlertDialog
        isOpen={deleteId !== null}
        leastDestructiveRef={cancelDeleteRef}
        onClose={() => setDeleteId(null)}
      >
        <AlertDialogOverlay />
        <AlertDialogContent mx={4}>
          <AlertDialogHeader fontSize="lg" fontWeight="bold">
            Remove this note?
          </AlertDialogHeader>
          <AlertDialogBody>
            This deletes the saved explanation and removes the highlight on the page. You cannot undo this from the
            panel.
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button ref={cancelDeleteRef} onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button colorScheme="red" ml={3} onClick={() => void confirmDelete()}>
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Modal isOpen={editingId !== null} onClose={() => setEditingId(null)} size="md">
        <ModalOverlay />
        <ModalContent mx={4}>
          <ModalHeader>Edit explanation</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              rows={8}
              placeholder="Your notes…"
            />
          </ModalBody>
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={() => setEditingId(null)}>
              Cancel
            </Button>
            <Button colorScheme="brand" onClick={() => void saveEdit()}>
              Save
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
