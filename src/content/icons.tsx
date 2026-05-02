import { Box, type IconProps } from '@chakra-ui/react';

/** Inline SVGs — avoids extra icon package weight in the content bundle. */

export function IconSparkles(props: IconProps) {
  return (
    <Box as="svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M9.5 2L11 7l5 .5L11.5 10 11 15l-1.5-5L4 9.5 8.5 7 9.5 2zM19 14l-1.25 3.75L14 19l3.75 1.25L19 24l1.25-3.75L24 19l-3.75-1.25L19 14zM5 16l-.75 2.25L2 19l2.25.75L5 22l.75-2.25L8 19l-2.25-.75L5 16z" />
    </Box>
  );
}

export function IconQuote(props: IconProps) {
  return (
    <Box as="svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M7 17a4 4 0 01-4-4V5h8v8a4 4 0 01-4 4zm12 0a4 4 0 01-4-4V5h8v8a4 4 0 01-4 4z" opacity={0.85} />
    </Box>
  );
}

export function IconBook(props: IconProps) {
  return (
    <Box
      as="svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden
      {...props}
    >
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20" strokeLinecap="round" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
      <path d="M12 6h8" strokeLinecap="round" opacity={0.5} />
    </Box>
  );
}

export function IconChevronLeft(props: IconProps) {
  return (
    <Box
      as="svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      aria-hidden
      {...props}
    >
      <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </Box>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <Box
      as="svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M3 6h18M8 6V4h8v2m2 0v14a2 2 0 01-2 2H8a2 2 0 01-2-2V6h12zM10 11v6M14 11v6" />
    </Box>
  );
}

export function IconPencil(props: IconProps) {
  return (
    <Box
      as="svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
    </Box>
  );
}
