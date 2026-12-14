const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const plain = (value) => JSON.parse(JSON.stringify(value));

function createHarness() {
  const cache = new Map();
  let stateIndex = 0;
  const stateSlots = [];
  let refIndex = 0;
  const refSlots = [];
  let effectIndex = 0;
  const effectDeps = [];
  let activeRerender = null;

  const jsx = (type, props, key) => ({ type, props, key });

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

  const overrides = {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': {
      ActivityIndicator: 'ActivityIndicator',
      KeyboardAvoidingView: 'KeyboardAvoidingView',
      Linking: { openURL: async () => {} },
      Modal: 'Modal',
      Platform: { OS: 'android' },
      Pressable: 'Pressable',
      ScrollView: 'ScrollView',
      StyleSheet: { create: (styles) => styles },
      Text: 'Text',
      TextInput: 'TextInput',
      View: 'View',
    },
    '@/src/components/common/Icons': {
      ChevronLeftIcon: 'ChevronLeftIcon',
      ChevronRightIcon: 'ChevronRightIcon',
      ClockIcon: 'ClockIcon',
      CloseIcon: 'CloseIcon',
    },
    '../../components/common/Icons': {
      ChevronLeftIcon: 'ChevronLeftIcon',
      ChevronRightIcon: 'ChevronRightIcon',
      ClockIcon: 'ClockIcon',
      CloseIcon: 'CloseIcon',
    },
    '../common/Icons': {
      ChevronLeftIcon: 'ChevronLeftIcon',
      ChevronRightIcon: 'ChevronRightIcon',
      ClockIcon: 'ClockIcon',
      CloseIcon: 'CloseIcon',
    },
    '../media/PublicImage': { PublicImage: 'PublicImage' },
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
        process: { env: {} },
        setTimeout,
        clearTimeout,
      },
      { filename: file }
    );
    return module.exports;
  }

  return {
    load,
    overrides,
    resetHooks(rerenderFn) {
      stateIndex = 0;
      refIndex = 0;
      effectIndex = 0;
      activeRerender = rerenderFn;
    },
  };
}

function flatten(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(flatten);
  return [tree, ...flatten(tree.props?.children)];
}

function text(tree) {
  if (tree == null || typeof tree === 'boolean') return '';
  if (typeof tree !== 'object') return String(tree);
  if (Array.isArray(tree)) return tree.map(text).join('');
  return text(tree.props?.children);
}

const SAMPLE_MESS = {
  id: 'c7f2c9d1-4b3e-4e11-9c2a-8b1f4a3c2d10',
  name: 'Annapurna Gharghuti Mess',
  locality: 'Sadar Bazar',
  city: 'Satara',
  postedByRole: 'MESS_OWNER',
  dietType: 'VEG',
  timings: '12:00 PM - 3:00 PM',
  dailyRate: 85,
  monthlyTiffinRate: 2600,
  mealPlans: 'Lunch and dinner',
  menuHighlight: '3 Chapati, 2 Bhaji, Dal, Rice',
  subscriptionDetails: 'Monthly advance',
  contactPhone: '+919822014567',
  avgRating: 4.8,
  reviewCount: 64,
  createdAt: '2026-12-10T09:15:00Z',
  photos: [
    {
      id: 'p1',
      imageUrl: 'https://roommitra.mock.invalid/mess/1.png',
      label: 'Daily thali',
      uploadedBy: 'MESS_OWNER',
      displayOrder: 0,
    },
  ],
};

test('validateMessEnquiry requires enquiry type, trims message and enforces 1000 character limit', () => {
  const h = createHarness();
  const { validateMessEnquiry, MAX_MESS_ENQUIRY_MESSAGE_LENGTH } = h.load(
    'src/features/mess/MessEnquirySheet.tsx'
  );

  assert.equal(MAX_MESS_ENQUIRY_MESSAGE_LENGTH, 1000);

  // Missing enquiry type fails
  const missingType = validateMessEnquiry({
    messId: SAMPLE_MESS.id,
    enquiryType: null,
    message: 'Hello',
  });
  assert.equal(missingType.valid, false);

  // Over 1000 characters fails
  const tooLong = validateMessEnquiry({
    messId: SAMPLE_MESS.id,
    enquiryType: 'TRIAL_MEAL',
    message: 'a'.repeat(1001),
  });
  assert.equal(tooLong.valid, false);

  // Whitespace-only message is omitted from payload
  const blankMsg = validateMessEnquiry({
    messId: SAMPLE_MESS.id,
    enquiryType: 'TRIAL_MEAL',
    message: '   \n  ',
  });
  assert.equal(blankMsg.valid, true);
  assert.deepEqual(plain(blankMsg.payload), {
    messId: SAMPLE_MESS.id,
    enquiryType: 'TRIAL_MEAL',
  });
  assert.equal('message' in blankMsg.payload, false);

  // Trimmed message at 1000 chars succeeds
  const maxMsg = 'x'.repeat(1000);
  const ok = validateMessEnquiry({
    messId: SAMPLE_MESS.id,
    enquiryType: 'MONTHLY_TIFFIN',
    message: `  ${'y'.repeat(10)}  `,
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(plain(ok.payload), {
    messId: SAMPLE_MESS.id,
    enquiryType: 'MONTHLY_TIFFIN',
    message: 'y'.repeat(10),
  });
  assert.equal(
    validateMessEnquiry({
      messId: SAMPLE_MESS.id,
      enquiryType: 'MONTHLY_TIFFIN',
      message: maxMsg,
    }).valid,
    true
  );
});

test('MessEnquirySheet supports both types, character limit, disabled/loading/duplicate states, error preservation and cancel/success', async () => {
  const h = createHarness();
  const { MessEnquirySheet } = h.load('src/features/mess/MessEnquirySheet.tsx');

  let visible = true;
  let submitCalls = 0;
  let lastPayload = null;
  let shouldFail = true;
  let holdSubmit = false;
  let releaseSubmit = null;
  let successPayload = null;
  let closeCalls = 0;

  let tree;
  const render = () => {
    h.resetHooks(render);
    tree = MessEnquirySheet({
      visible,
      mess: SAMPLE_MESS,
      onClose: () => {
        closeCalls += 1;
        visible = false;
      },
      onSubmit: async (payload) => {
        submitCalls += 1;
        lastPayload = payload;
        if (holdSubmit) {
          await new Promise((resolve) => {
            releaseSubmit = resolve;
          });
        }
        if (shouldFail) {
          throw new Error('Could not reach enquiry service.');
        }
      },
      onSuccess: (payload) => {
        successPayload = payload;
      },
    });
  };
  render();

  const getSendBtn = () =>
    flatten(tree).find((n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Send Enquiry');
  const getCancelBtn = () =>
    flatten(tree).find((n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Cancel');
  const getInput = () => flatten(tree).find((n) => n.type === 'TextInput');
  const getOption = (label) =>
    flatten(tree).find(
      (n) => n.type === 'Pressable' && n.props?.accessibilityRole === 'radio' && text(n).includes(label)
    );

  // Heading, mess name, locality/city, rates, and initial disabled state
  const allText = text(tree);
  assert.ok(allText.includes('Enquire About Mess'));
  assert.ok(allText.includes('Annapurna Gharghuti Mess'));
  assert.ok(allText.includes('Sadar Bazar, Satara'));
  assert.ok(allText.includes('₹85/meal'));
  assert.ok(allText.includes('₹2,600/mo'));
  assert.ok(allText.includes('Try a meal before choosing a monthly plan.'));
  assert.ok(allText.includes('Enquire about monthly tiffin availability.'));
  assert.equal(getSendBtn().props.disabled, true);
  assert.equal(getInput().props.placeholder, 'Ask about meal availability, timings or delivery...');
  assert.equal(getInput().props.maxLength, 1000);
  assert.ok(allText.includes('0/1000'));

  // Select Trial Meal -> Send Enquiry becomes enabled
  getOption('Trial Meal').props.onPress();
  assert.equal(getOption('Trial Meal').props.accessibilityState.selected, true);
  assert.equal(getSendBtn().props.disabled, false);

  // Switch to Monthly Tiffin and enter message over 1000 chars (clamped at 1000)
  getOption('Monthly Tiffin').props.onPress();
  assert.equal(getOption('Monthly Tiffin').props.accessibilityState.selected, true);
  assert.equal(getOption('Trial Meal').props.accessibilityState.selected, false);
  getInput().props.onChangeText('  Need tiffin from Monday  ');
  assert.ok(text(tree).includes('27/1000'));

  // Failed submission preserves message and selected type, stays open, and shows inline error
  getSendBtn().props.onPress();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(submitCalls, 1);
  assert.equal(closeCalls, 0);
  assert.equal(successPayload, null);
  assert.equal(getInput().props.value, '  Need tiffin from Monday  ');
  assert.equal(getOption('Monthly Tiffin').props.accessibilityState.selected, true);
  assert.ok(text(tree).includes('Could not reach enquiry service.'));

  // Duplicate-tap prevention & loading state while submitting
  shouldFail = false;
  holdSubmit = true;
  getSendBtn().props.onPress();
  getSendBtn().props.onPress();
  assert.equal(submitCalls, 2);
  assert.equal(getSendBtn().props.disabled, true);
  assert.ok(text(tree).includes('Sending enquiry…'));
  releaseSubmit();
  await new Promise((resolve) => setTimeout(resolve, 0));

  // Success trims message, fires onSuccess, closes and clears draft
  assert.equal(submitCalls, 2);
  assert.deepEqual(plain(lastPayload), {
    messId: SAMPLE_MESS.id,
    enquiryType: 'MONTHLY_TIFFIN',
    message: 'Need tiffin from Monday',
  });
  assert.deepEqual(plain(successPayload), plain(lastPayload));
  assert.equal(closeCalls, 1);
  assert.equal(visible, false);

  // Reopen -> draft cleared, Send disabled again, Cancel clears and closes
  visible = true;
  render();
  assert.equal(getSendBtn().props.disabled, true);
  assert.equal(getInput().props.value, '');
  getOption('Trial Meal').props.onPress();
  getInput().props.onChangeText('Lunch today?');
  getCancelBtn().props.onPress();
  assert.equal(closeCalls, 2);
  assert.equal(visible, false);

  // Omitting onSubmit never shows fake success
  const h2 = createHarness();
  const { MessEnquirySheet: SheetNoApi } = h2.load('src/features/mess/MessEnquirySheet.tsx');
  let noApiClosed = 0;
  let noApiSuccess = 0;
  let noApiTree;
  const renderNoApi = () => {
    h2.resetHooks(renderNoApi);
    noApiTree = SheetNoApi({
      visible: true,
      mess: SAMPLE_MESS,
      onClose: () => {
        noApiClosed += 1;
      },
      onSuccess: () => {
        noApiSuccess += 1;
      },
    });
  };
  renderNoApi();
  flatten(noApiTree)
    .find((n) => n.type === 'Pressable' && n.props?.accessibilityRole === 'radio' && text(n).includes('Trial Meal'))
    .props.onPress();
  flatten(noApiTree)
    .find((n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Send Enquiry')
    .props.onPress();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(noApiClosed, 0);
  assert.equal(noApiSuccess, 0);
  assert.ok(text(noApiTree).includes('Mess enquiry API integration is pending.'));
});

test('MessDetailModal opens MessEnquirySheet from Enquire Now, preserves Call and displays toast on confirmed enquiry', async () => {
  const h = createHarness();
  let selectedId = SAMPLE_MESS.id;
  h.overrides['@/src/store/filterStore'] = {
    useFilterStore: () => ({
      selectedMessId: selectedId,
      openMessDetail: (next) => {
        selectedId = next;
      },
    }),
  };
  h.overrides['../../store/filterStore'] = h.overrides['@/src/store/filterStore'];
  h.overrides['../../features/mess/useMessDetail'] = {
    useMessDetail: () => ({ loading: false, data: SAMPLE_MESS }),
  };
  h.overrides['../../features/mess/useMessEnquirySubmission'] = {
    useMessEnquirySubmission: () => async () => {},
    acknowledgeMessEnquiry() {},
  };

  const { MessDetailModal } = h.load('src/components/modals/MessDetailModal.tsx');

  let tree;
  const render = () => {
    h.resetHooks(render);
    tree = MessDetailModal({
      onSubmitEnquiry: async () => {},
    });
  };
  render();

  const detailContentNode = flatten(tree).find((n) => typeof n.type === 'function');
  const detailTree = detailContentNode.type(detailContentNode.props);

  // Call and Enquire Now are both present and active
  assert.ok(
    flatten(detailTree).find((n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Call mess')
  );
  const enquireBtn = flatten(detailTree).find(
    (n) => n.type === 'Pressable' && n.props?.accessibilityLabel === 'Enquire Now'
  );
  assert.ok(enquireBtn);
  assert.equal(Boolean(enquireBtn.props.disabled), false);

  // Sheet initially closed
  const findSheet = () => flatten(tree).find((n) => n.type.name === 'MessEnquirySheet');
  assert.equal(findSheet().props.visible, false);

  // Tap Enquire Now -> opens sheet
  enquireBtn.props.onPress();
  assert.equal(findSheet().props.visible, true);

  // Trigger confirmed success -> closes sheet, keeps MessDetailModal open, shows toast
  findSheet().props.onSuccess({
    messId: SAMPLE_MESS.id,
    enquiryType: 'TRIAL_MEAL',
  });
  findSheet().props.onClose();
  assert.equal(findSheet().props.visible, false);
  assert.equal(selectedId, SAMPLE_MESS.id);
  assert.ok(text(tree).includes('Enquiry sent to Annapurna Gharghuti Mess!'));
});
