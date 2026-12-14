// Runs with existing TypeScript + Node only. Transport, hooks and native views are mocked;
// these tests do not contact a backend or replace device/runtime verification.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
function load(file, dependencies, globals = {}) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module,
      exports: module.exports,
      console,
      setTimeout,
      clearTimeout,
      URL,
      require(name) {
        if (name.endsWith('/mocks/mockConfig') && !(name in dependencies))
          return { isMockMode: () => false, assertRealSessionSafe() {} };
        if (name === './messPublication' && !(name in dependencies))
          return load('src/features/mess/messPublication.ts', { './types': types });
        if (name === './messEnquiry' && !(name in dependencies))
          return load('src/features/mess/messEnquiry.ts', { './types': types });
        if (name === './messManagement' && !(name in dependencies))
          return load('src/features/mess/messManagement.ts', { './types': types });
        if (!(name in dependencies)) throw new Error(`Unmocked import: ${name}`);
        return dependencies[name];
      },
      ...globals,
    },
    { filename: file }
  );
  return module.exports;
}
const types = load('src/features/mess/types.ts', {});
const plain = (value) => JSON.parse(JSON.stringify(value));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

function apiHarness() {
  const requests = [],
    routes = [];
  let user = { id: 'user-a' },
    cleared = 0,
    token = 'access-token';
  let reply = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { searchMesses: [] } }),
  });
  const auth = {
    getState: () => ({
      user,
      clearSessionLocal: async () => {
        cleared++;
        user = null;
        token = null;
      },
    }),
  };
  const client = load(
    'src/lib/graphqlClient.ts',
    {
      'expo-constants': { default: {} },
      'react-native': { Platform: { OS: 'android' } },
      './tokenStorage': { tokenStorage: { getAccessToken: async () => token } },
    },
    {
      process: { env: { EXPO_PUBLIC_GRAPHQL_URL: 'https://example.invalid/graphql' } },
      fetch: async (url, options) => {
        requests.push({ url, ...options });
        return reply();
      },
    }
  );
  const api = load('src/features/mess/messApi.ts', {
    './types': types,
    'expo-router': { router: { replace: (route) => routes.push(route) } },
    '@/src/lib/graphqlClient': client,
    '@/src/store/authStore': { useAuthStore: auth },
  });
  return {
    ...api,
    requests,
    routes,
    client,
    setReply: (fn) => {
      reply = fn;
    },
    setUser: (value) => {
      user = value;
    },
    get cleared() {
      return cleared;
    },
  };
}

// Deterministic hook lifecycle runner; does not emulate native layout or gestures.
function hookRunner() {
  const slots = [];
  let cursor = 0,
    dirty = true,
    effects = [],
    renderFn,
    value,
    mounted = true;
  const react = {
    useRef(initial) {
      const i = cursor++;
      return (slots[i] ??= { current: initial });
    },
    useState(initial) {
      const i = cursor++;
      if (!slots[i]) slots[i] = { value: typeof initial === 'function' ? initial() : initial };
      return [
        slots[i].value,
        (next) => {
          if (!mounted) throw new Error('State updated after unmount');
          const updated = typeof next === 'function' ? next(slots[i].value) : next;
          if (!Object.is(updated, slots[i].value)) {
            slots[i].value = updated;
            dirty = true;
          }
        },
      ];
    },
    useEffect(fn, deps) {
      const i = cursor++,
        previous = slots[i];
      if (!previous || deps.some((dep, index) => !Object.is(dep, previous.deps[index]))) {
        effects.push(() => {
          previous?.cleanup?.();
          slots[i] = { deps, cleanup: fn() };
        });
      }
    },
  };
  function render() {
    for (let i = 0; dirty && mounted; i++) {
      if (i > 20) throw new Error('Render loop');
      cursor = 0;
      dirty = false;
      effects = [];
      value = renderFn();
      effects.forEach((effect) => effect());
    }
    return value;
  }
  return {
    react,
    get value() {
      return value;
    },
    run(fn) {
      renderFn = fn;
      dirty = true;
      return render();
    },
    async settle() {
      for (let i = 0; i < 5; i++) {
        await Promise.resolve();
        render();
      }
    },
    unmount() {
      mounted = false;
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}

module.exports = { load, types, plain, deferred, apiHarness, hookRunner };
