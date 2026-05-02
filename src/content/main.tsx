import { createRoot } from 'react-dom/client';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { ChakraProvider, extendTheme } from '@chakra-ui/react';
import CompanionApp from './CompanionApp';

const HOST_ID = 'companion-extension-root';

const theme = extendTheme({
  config: {
    initialColorMode: 'light',
    useSystemColorMode: false,
  },
  fonts: {
    heading:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    body: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  colors: {
    brand: {
      50: '#eef2ff',
      100: '#e0e7ff',
      200: '#c7d2fe',
      300: '#a5b4fc',
      400: '#818cf8',
      500: '#6366f1',
      600: '#4f46e5',
      700: '#4338ca',
      800: '#3730a3',
      900: '#312e81',
    },
  },
  components: {
    Button: {
      baseStyle: {
        fontWeight: '600',
        rounded: 'lg',
      },
    },
    Badge: {
      baseStyle: {
        fontWeight: '600',
        textTransform: 'none',
      },
    },
  },
});

function mount(): void {
  if (document.getElementById(HOST_ID)) return;

  const host = document.createElement('div');
  host.id = HOST_ID;
  Object.assign(host.style, {
    all: 'initial',
    position: 'fixed',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
    zIndex: '2147483646',
  });

  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: 'closed' });
  const cache = createCache({
    key: 'companion-emotion',
    container: shadow,
  });

  const mountEl = document.createElement('div');
  shadow.appendChild(mountEl);

  const root = createRoot(mountEl);
  root.render(
    <CacheProvider value={cache}>
      <ChakraProvider theme={theme}>
        <CompanionApp />
      </ChakraProvider>
    </CacheProvider>,
  );
}

mount();
