const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');

function createHarness() {
  const cache = new Map();
  const routes = [];
  const env = {
    EXPO_PUBLIC_MOCK_MODE: 'true',
    EXPO_PUBLIC_GRAPHQL_URL: 'https://real.example.invalid/graphql',
  };

  let stateIndex = 0;
  const stateSlots = [];
  let refIndex = 0;
  const refSlots = [];
  let memoIndex = 0;
  const memoSlots = [];
  let effectIndex = 0;
  const effectDeps = [];
  let activeRerender = null;

  const jsx = (type, props) => ({ type, props });

  const react = {
    useState(initial) {
      const idx = stateIndex++;
      if (!(idx in stateSlots)) {
        stateSlots[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (next) => {
        stateSlots[idx] = typeof next === 'function' ? next(stateSlots[idx]) : next;
        activeRerender?.();
      };
      return [stateSlots[idx], setState];
    },
    useRef(initial) {
      const idx = refIndex++;
      if (!(idx in refSlots)) {
        refSlots[idx] = { current: initial };
      }
      return refSlots[idx];
    },
    useMemo(factory, deps) {
      const idx = memoIndex++;
      const prev = memoSlots[idx];
      const changed =
        !prev ||
        !deps ||
        deps.length !== prev.deps.length ||
        deps.some((d, i) => !Object.is(d, prev.deps[i]));
      if (changed) {
        memoSlots[idx] = { deps: deps ? [...deps] : [], value: factory() };
      }
      return memoSlots[idx].value;
    },
    useCallback(fn) {
      return fn;
    },
    useEffect(fn, deps) {
      const idx = effectIndex++;
      const prev = effectDeps[idx];
      const changed =
        !prev ||
        !deps ||
        deps.length !== prev.length ||
        deps.some((d, i) => !Object.is(d, prev[i]));
      if (changed) {
        effectDeps[idx] = deps ? [...deps] : undefined;
        fn();
      }
    },
  };

  const icon = (name) => name;
  const overrides = {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': {
      ActivityIndicator: 'ActivityIndicator',
      KeyboardAvoidingView: 'KeyboardAvoidingView',
      Modal: 'Modal',
      Platform: { OS: 'android' },
      Pressable: 'Pressable',
      ScrollView: 'ScrollView',
      StyleSheet: { create: (styles) => styles },
      Text: 'Text',
      TextInput: 'TextInput',
      View: 'View',
      useWindowDimensions: () => ({ width: 390, height: 844 }),
    },
    'react-native-safe-area-context': {
      SafeAreaView: 'SafeAreaView',
    },
    'expo-router': {
      router: {
        back: () => routes.push('back'),
        push: (route) => routes.push(route),
        replace: (route) => routes.push(route),
      },
    },
    'expo-constants': { default: {} },
    'expo-image-picker': {},
    'expo-document-picker': {},
    'expo-secure-store': {
      getItemAsync: async () => null,
      setItemAsync: async () => {},
      deleteItemAsync: async () => {},
    },
    'lucide-react-native': {
      AlertCircle: icon('AlertCircle'),
      ArrowLeft: icon('ArrowLeft'),
      Check: icon('Check'),
      CheckCircle2: icon('CheckCircle2'),
      Eye: icon('Eye'),
      EyeOff: icon('EyeOff'),
      MapPin: icon('MapPin'),
      Plus: icon('Plus'),
      RefreshCw: icon('RefreshCw'),
      Star: icon('Star'),
      Tag: icon('Tag'),
      X: icon('X'),
    },
  };

  function load(file) {
    const absolute = path.resolve(root, file);
    if (cache.has(absolute)) return cache.get(absolute).exports;
    const module = { exports: {} };
    cache.set(absolute, module);
    const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
      fileName: absolute,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText;

    function resolve(name) {
      if (name in overrides) return overrides[name];
      if (name.startsWith('.') || name.startsWith('@/')) {
        const resolved = name.startsWith('@/')
          ? path.join(root, name.slice(2))
          : path.resolve(path.dirname(absolute), name);
        if (resolved.endsWith('.png')) return 777;
        const found = [resolved, ...['.ts', '.tsx', '.js'].map((ext) => resolved + ext)].find(
          (item) => fs.existsSync(item) && fs.statSync(item).isFile()
        );
        if (!found) throw new Error(`Cannot resolve ${name} from ${absolute}`);
        return load(found);
      }
      return require(name);
    }

    vm.runInNewContext(
      code,
      {
        module,
        exports: module.exports,
        require: resolve,
        console,
        process: { env },
        __DEV__: true,
        setTimeout,
        clearTimeout,
        URL,
        AbortController,
        FormData,
        Blob,
      },
      { filename: file }
    );
    return module.exports;
  }

  return {
    load,
    overrides,
    routes,
    resetHooks(rerenderFn) {
      stateIndex = 0;
      refIndex = 0;
      memoIndex = 0;
      effectIndex = 0;
      activeRerender = rerenderFn;
    },
  };
}

function nodes(value) {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(nodes);
  return [value, ...nodes(value.props?.children)];
}

test('postMessValidation enforces required fields, UI lengths, positive rates, phone, labels and cover photo', () => {
  const h = createHarness();
  const v = h.load('src/features/mess/postMessValidation.ts');

  const init = v.createInitialPostMessForm('Satara');
  assert.equal(init.city, 'Satara');
  assert.equal(init.postedByRole, 'MESS_OWNER');
  assert.equal(init.dietType, 'VEG');

  const baseForm = {
    ...init,
    name: 'Annapurna Mess',
    locality: 'Sadar Bazar',
    timings: '12:00 PM - 3:00 PM',
    dailyRate: '85',
    monthlyTiffinRate: '2600',
    menuHighlight: '3 Chapati, 2 Bhaji, Dal, Rice',
  };
  const validPhotos = [
    {
      localId: 'p1',
      mediaId: 'm1',
      imageUrl: 'https://roommitra.mock.invalid/uploads/1.png',
      label: 'Meal / Thali',
      isCover: true,
    },
  ];

  // Empty form fails
  const empty = v.validatePostMessForm({ form: v.createInitialPostMessForm(''), photos: [] });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.city);
  assert.ok(empty.errors.locality);
  assert.ok(empty.errors.timings);
  assert.ok(empty.errors.dailyRate);
  assert.ok(empty.errors.monthlyTiffinRate);
  assert.ok(empty.errors.menuHighlight);
  assert.ok(empty.errors.photos);

  // Max length checks: timings 140, menuHighlight/mealPlans/subscriptionDetails 500, label 80
  assert.equal(
    v.validatePostMessForm({
      form: { ...baseForm, timings: 'a'.repeat(141) },
      photos: validPhotos,
    }).valid,
    false
  );
  assert.equal(
    v.validatePostMessForm({
      form: { ...baseForm, menuHighlight: 'a'.repeat(501) },
      photos: validPhotos,
    }).valid,
    false
  );
  assert.equal(
    v.validatePostMessForm({
      form: { ...baseForm, mealPlans: 'a'.repeat(501) },
      photos: validPhotos,
    }).valid,
    false
  );
  assert.equal(
    v.validatePostMessForm({
      form: { ...baseForm, subscriptionDetails: 'a'.repeat(501) },
      photos: validPhotos,
    }).valid,
    false
  );
  assert.equal(
    v.validatePostMessForm({
      form: baseForm,
      photos: [{ ...validPhotos[0], label: 'a'.repeat(81) }],
    }).valid,
    false
  );

  // Zero or negative or decimal prices fail
  for (const badPrice of ['0', '-10', '85.5', 'abc']) {
    assert.equal(
      v.validatePostMessForm({
        form: { ...baseForm, dailyRate: badPrice },
        photos: validPhotos,
      }).valid,
      false
    );
    assert.equal(
      v.validatePostMessForm({
        form: { ...baseForm, monthlyTiffinRate: badPrice },
        photos: validPhotos,
      }).valid,
      false
    );
  }

  // Phone validation: invalid rejected, valid 10-digit Indian mobile accepted
  assert.equal(
    v.validatePostMessForm({
      form: { ...baseForm, contactPhone: '5123456789' },
      photos: validPhotos,
    }).valid,
    false
  );
  const ok = v.validatePostMessForm({
    form: {
      ...baseForm,
      postedByRole: 'CUSTOMER',
      dietType: 'VEG_AND_NON_VEG',
      mealPlans: 'Lunch + Dinner',
      subscriptionDetails: 'Monthly advance',
      contactPhone: '+91 9876543210',
    },
    photos: validPhotos,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.input.postedByRole, 'CUSTOMER');
  assert.equal(ok.input.dietType, 'VEG_AND_NON_VEG');
  assert.equal(ok.input.dailyRate, 85);
  assert.equal(ok.input.monthlyTiffinRate, 2600);
  assert.equal(ok.input.contactPhone, '+919876543210');

  // Cover uniqueness
  assert.equal(
    v.validatePostMessForm({
      form: baseForm,
      photos: [{ ...validPhotos[0], isCover: false }],
    }).valid,
    false
  );
  assert.equal(
    v.validatePostMessForm({
      form: baseForm,
      photos: [
        validPhotos[0],
        { ...validPhotos[0], localId: 'p2', mediaId: 'm2', isCover: true },
      ],
    }).valid,
    false
  );
});

test('MessPhotoSection enables cover selection, defaults first photo to cover, allows switching and uploads via Mock Mode', async () => {
  const h = createHarness();
  await h.load('src/store/authStore.ts').useAuthStore.getState().hydrateSession();
  const { MessPhotoSection } = h.load('src/components/media/MessPhotoSection.tsx');

  let uploaded = [];
  let uploadState = null;
  let tree;
  const render = () => {
    h.resetHooks(render);
    tree = MessPhotoSection({
      onPhotosChange: (items) => {
        uploaded = items;
      },
      onUploadStateChange: (state) => {
        uploadState = state;
      },
    });
  };
  render();

  assert.equal(tree.props.enableCoverSelection, true);
  assert.equal(typeof tree.props.onSelectCover, 'function');

  const fileA = { uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 1200 };
  const fileB = { uri: 'file:///b.jpg', name: 'b.jpg', mimeType: 'image/jpeg', size: 1400 };
  tree.props.onAddFiles([fileA, fileB]);
  assert.equal(tree.props.photos.length, 2);
  assert.equal(tree.props.photos[0].isCover, true);
  assert.equal(tree.props.photos[1].isCover, false);
  assert.equal(uploadState.hasPendingOrFailed, true);

  await tree.props.onUploadAll();
  assert.equal(uploaded.length, 2);
  assert.equal(uploaded[0].isCover, true);
  assert.equal(uploaded[1].isCover, false);
  assert.equal(uploadState.hasPendingOrFailed, false);

  // Switch cover to second photo
  tree.props.onSelectCover(tree.props.photos[1].id);
  assert.equal(uploaded[0].isCover, false);
  assert.equal(uploaded[1].isCover, true);

  // Remove cover photo -> remaining first photo becomes cover
  tree.props.onRemovePhoto(tree.props.photos[1].id);
  assert.equal(uploaded.length, 1);
  assert.equal(uploaded[0].isCover, true);
});

test('PostMessScreen disables submit until valid, prevents duplicate taps, preserves values on error and shows MessPublishedConfirmation on success', async () => {
  const h = createHarness();
  const authStore = h.load('src/store/authStore.ts').useAuthStore;
  const cityStore = h.load('src/store/cityStore.ts').useCityStore;
  await authStore.getState().hydrateSession();
  h.overrides['@/src/store/authStore'] = {
    useAuthStore: Object.assign((select) => select(authStore.getState()), {
      getState: authStore.getState,
    }),
  };
  h.overrides['@/src/store/cityStore'] = {
    useCityStore: Object.assign((select) => select(cityStore.getState()), {
      getState: cityStore.getState,
    }),
  };

  h.overrides['@/src/components/media/MessPhotoSection'] = {
    MessPhotoSection: 'MessPhotoSection',
  };

  const { PostMessScreen } = h.load('src/features/mess/PostMessScreen.tsx');

  let submitCalls = 0;
  let shouldFail = true;
  let holdSubmit = false;
  let releaseSubmit = null;
  let submittedPayload = null;
  let successSummary = null;

  let tree;
  const render = () => {
    h.resetHooks(render);
    tree = PostMessScreen({
      onSubmit: async (payload) => {
        submitCalls += 1;
        submittedPayload = payload;
        if (holdSubmit) {
          await new Promise((resolve) => {
            releaseSubmit = resolve;
          });
        }
        if (shouldFail) {
          throw new Error('Server rejected submission.');
        }
        return {
          id: 'c0000000-0000-4000-8000-000000000099',
          name: payload.input.name,
          locality: payload.input.locality,
          city: payload.input.city,
          dietType: payload.input.dietType,
          postedByRole: payload.input.postedByRole,
          dailyRate: payload.input.dailyRate,
          monthlyTiffinRate: payload.input.monthlyTiffinRate,
        };
      },
      onSuccess: (summary) => {
        successSummary = summary;
      },
    });
  };
  render();

  const getSubmitBtn = () =>
    nodes(tree).find((n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Post Mess Directly');
  const findInput = (placeholderPrefix) =>
    nodes(tree).find(
      (n) => n.type === 'TextInput' && String(n.props?.placeholder ?? '').startsWith(placeholderPrefix)
    );

  // Initially disabled and confirmation is not shown
  assert.equal(getSubmitBtn().props.disabled, true);
  assert.equal(findInput('e.g. Satara').props.value, 'Satara');

  // Fill required fields and upload photo
  findInput('e.g. Annapurna').props.onChangeText('Annapurna Mess');
  findInput('e.g. Sadar').props.onChangeText('Sadar Bazar');
  findInput('e.g. 12:00 PM').props.onChangeText('12 PM - 3 PM');
  findInput('e.g. 85').props.onChangeText('85');
  findInput('e.g. 2600').props.onChangeText('2600');
  findInput('e.g. 3 Chapati').props.onChangeText('3 Chapati, 2 Bhaji');

  const getPhotoSectionProps = () =>
    nodes(tree).find((n) => n.type === 'MessPhotoSection').props;

  getPhotoSectionProps().onUploadStateChange({
    selectedCount: 1,
    uploadedCount: 1,
    uploading: false,
    hasPendingOrFailed: false,
  });
  getPhotoSectionProps().onPhotosChange([
    {
      localId: 'p1',
      mediaId: 'm1',
      imageUrl: 'https://roommitra.mock.invalid/uploads/1.png',
      label: 'Meal / Thali',
      isCover: true,
    },
  ]);

  assert.equal(getSubmitBtn().props.disabled, false);

  // Failed submit preserves form values and shows inline error without confirmation
  getSubmitBtn().props.onPress();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(submitCalls, 1);
  assert.equal(findInput('e.g. Annapurna').props.value, 'Annapurna Mess');
  assert.equal(successSummary, null);
  assert.ok(
    nodes(tree).some((n) => n.type === 'Text' && n.props?.children === 'Server rejected submission.')
  );

  // Duplicate taps while submitting are blocked
  shouldFail = false;
  holdSubmit = true;
  getSubmitBtn().props.onPress();
  getSubmitBtn().props.onPress();
  assert.equal(submitCalls, 2);
  assert.equal(getSubmitBtn().props.disabled, true);
  releaseSubmit();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(submitCalls, 2);

  assert.equal(submittedPayload.input.name, 'Annapurna Mess');
  assert.equal(successSummary.name, 'Annapurna Mess');
  assert.equal(tree.type.name, 'MessPublishedConfirmation');

  const confirmation = tree.type(tree.props);
  assert.ok(nodes(confirmation).some((n) => n.type === 'Text' && n.props?.children === 'Mess Published'));
  const buttons = nodes(confirmation).filter((n) => n.type.name === 'AuthButton');
  assert.equal(buttons[0].props.label, 'Go Back to Mess');
  assert.equal(buttons[1].props.label, 'Go Back to Home');
  buttons[0].props.onPress();
  buttons[1].props.onPress();
  assert.deepEqual(h.routes, ['/mess', '/']);
});

test('existing Post Mess route publishes through real mock upload/mutation wiring and preserves draft on backend failure', async () => {
  const h = createHarness();
  const auth = h.load('src/store/authStore.ts').useAuthStore;
  const city = h.load('src/store/cityStore.ts').useCityStore;
  await auth.getState().hydrateSession();
  for (const [module, store, name] of [
    ['@/src/store/authStore', auth, 'useAuthStore'], ['@/src/store/cityStore', city, 'useCityStore'],
  ]) h.overrides[module] = { [name]: Object.assign(select => select(store.getState()), { getState: store.getState }) };
  h.overrides['@/src/components/media/MessPhotoSection'] = { MessPhotoSection: 'MessPhotoSection' };
  const config = h.load('src/mocks/mockConfig.ts').mockConfig;
  config.delayMs = 0;
  const uploaded = await h.load('src/lib/uploadClient.ts').uploadApi.uploadMessPhotos([
    { uri: 'file:///published.jpg', name: 'published.jpg', mimeType: 'image/jpeg', size: 1200 },
  ]);
  const filter = h.load('src/store/filterStore.ts').useFilterStore;
  filter.setState({ messDietFilter: 'Veg', messSearchQuery: 'Published mess test' });
  const revision = filter.getState().messDiscoveryRevision;
  const Route = h.load('src/app/(provider)/post-mess.tsx').default;
  let tree;
  const render = () => { h.resetHooks(render); const screen = Route(); tree = screen.type(screen.props); };
  render();
  const field = prefix => nodes(tree).find(node => node.type === 'TextInput' && String(node.props.placeholder ?? '').startsWith(prefix));
  const submit = () => nodes(tree).find(node => node.props?.accessibilityLabel === 'Post Mess Directly');
  field('e.g. Annapurna').props.onChangeText('Published mess test');
  field('e.g. Sadar').props.onChangeText('Sadar Bazar');
  field('e.g. 12:00 PM').props.onChangeText('12–3 PM');
  field('e.g. 85').props.onChangeText('85');
  field('e.g. 2600').props.onChangeText('2600');
  field('e.g. 3 Chapati').props.onChangeText('Chapati and dal');
  const photoSection = nodes(tree).find(node => node.type === 'MessPhotoSection');
  photoSection.props.onPhotosChange(uploaded.photos.map(photo => ({ ...photo, localId: photo.mediaId, label: 'Thali', isCover: true })));
  photoSection.props.onUploadStateChange({ selectedCount: 1, uploadedCount: 1, uploading: false, hasPendingOrFailed: false });
  config.scenario = 'validation'; config.operations = ['createMessListing'];
  submit().props.onPress();
  for (let i = 0; i < 30 && submit()?.props.disabled; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(nodes(tree).some(node => node.type === 'Text' && node.props.children === 'Simulated validation failure.'));
  assert.equal(field('e.g. Annapurna').props.value, 'Published mess test');
  assert.equal(h.load('src/mocks/mockApi.ts').mockSnapshot().messes.length, 12);
  config.scenario = 'success';
  submit().props.onPress(); submit().props.onPress();
  for (let i = 0; i < 30 && tree.type?.name !== 'MessPublishedConfirmation'; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(tree.type.name, 'MessPublishedConfirmation');
  assert.equal(tree.props.mess.name, 'Published mess test');
  assert.equal(h.load('src/mocks/mockApi.ts').mockSnapshot().messes.length, 13);
  assert.equal(filter.getState().messDiscoveryRevision, revision + 1);
  assert.equal(filter.getState().messDietFilter, 'Veg'); assert.equal(filter.getState().messSearchQuery, 'Published mess test');
  assert.equal(city.getState().city, 'Satara');
  const api = h.load('src/features/mess/messApi.ts').messApi;
  assert.equal((await api.search({ city: 'Satara', query: 'Published mess test', dietType: 'VEG' }))[0].id, tree.props.mess.id);
  const confirmation = tree.type(tree.props);
  const buttons = nodes(confirmation).filter(node => node.type.name === 'AuthButton');
  buttons[0].props.onPress(); buttons[1].props.onPress();
  assert.deepEqual(h.routes, ['/mess', '/']);
});
