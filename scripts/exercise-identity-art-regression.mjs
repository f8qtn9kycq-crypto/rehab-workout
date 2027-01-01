import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
const temporary = mkdtempSync(join(process.cwd(), '.identity-art-regression-'));
try {
  const ytwFolder = '/exercise-visuals/detail/catalog-prone-ytw/';
  for (const [file, hash] of [
    ['y.webp', 'a845e91b6ca5bb488463b4c27733a7aab7e7800f8f2bbd34195efeb511c8ea1c'],
    ['t.webp', '2721fcaadb4bb92b86c166b0810d1b6e85328661ea83f23feb3038586685d0ad'],
    ['w.webp', '8832aa5a7941a802915ee3b4ee28988e7697d5da110d44f656acc14eb34b26de'],
  ]) {
    const bytes = readFileSync('public' + ytwFolder + file);
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP', file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, file);
  }
  const chinStart = '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-start.webp';
  const chinFinish = '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp';
  const chinOriginal = '/exercise-visuals/movements/shoulder-neck-chin-tuck.png';
  const frozenPilot = {
    'catalog-bench-press': ['benchPress', '86dea0b4c455c331c65f7fc131c5b565332c21496371ce6e521760c634d2dd66', '7c0cba388bbf4bc0e653607d0864690c834adad534ad5da2967af6bef0f7ecd0'],
    'catalog-seated-row': ['seatedRow', '75fa5f5c07a7b98d5e90607184328b0bd15c34cb09b797883a747fc574f9ebf3', '03dcef97b490925a8ae684c4fbd22d595f47cd4aa6726922b63ce57148885565'],
    'catalog-shoulder-press': ['shoulderPress', '8f88834c877033273e1ba12f5c22eee6b3216cc5aa05a573dad4af4438ecc0af', '4ca36983ecc9601c0df394990dab30080b26ea3119fd2d38574b607879ad12ba'],
    'catalog-squat': ['squat', '7b72761ffec601bcfd09f076213211823977f948c15be57598d0792c48cd2f49', '5cb17d7496ec2763a3339f199bb7c9f44d2d79a896f866c26c8a2885270064ce'],
    'catalog-pull-up': ['pullUp', '754ba0e4ee8df1b7d59f10bb7eae7029f7180983817b213c437bbec0b463e0a6', '7e9b20e6242f19b0622488a283bcc6b91063ecaf07ab9198f94b70c527627be6'],
    'catalog-dip': ['dip', '50b9b1b3b65d71ed34de260f348108d94d2fc0915d37288d76967759f620299b', 'd1fd5669361207b355c974efcdaa7e4340a12fcdc60b22823315e80394b1f931'],
    'catalog-lat-pulldown': ['latPulldown', '4f8f5f1e5bcac608d6dbb1d6c0f6540d4810a34bd12e8668b849a708da2b1516', '70428db979bbba43c8fc28dc2fd88935842f40940fa079995ed0b69ba50e88c0'],
    'catalog-leg-extension': ['legExtension', '727b8283ca1af45c34cdfc76de5c71905c1ef4944ee8795b419d7d1d1e62c596', '0e6759a9db4d34b0036289399e1b035cdbef34b734722760fa56df84783e954b'],
  };
  const pilotSrc = id => '/exercise-visuals/detail/' + id + '/frozen-equivalent.webp';
  // The retained side view is the earlier #438 presentation, not the frozen-equivalent asset on main.
  const benchStyleSrc = '/exercise-visuals/detail/catalog-bench-press/breathing-style-v2.webp';
  const benchAlternateSrc = '/exercise-visuals/detail/catalog-bench-press/alternate-angle.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + benchAlternateSrc)).digest('hex'), '58f6c03f03a6c98fff0d22ea8c2b8338d5da2447d82d39f94152859305307ba3', 'optional bench angle remains the pixel-equivalent reviewed source');
  assert.equal(createHash('sha256').update(readFileSync('public' + benchStyleSrc)).digest('hex'), '5cfda948cca3432e3ebc3e507a51a172abd55e6729ef20cafd127fc130561c3d', 'bench style v2');
  const seatedRowStyleSrc = '/exercise-visuals/detail/catalog-seated-row/breathing-style-v2.webp';
  const approvedNeckArt = {"neck-heat-relax":"/exercise-visuals/detail/neck-heat-relax/breathing-style-v2.webp","neck-wall-posture":"/exercise-visuals/detail/neck-wall-posture/breathing-style-v2.webp"};
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedNeckArt['neck-heat-relax'])).digest('hex'), '50c0bb56027b0e8c3e873b884feaffb308240f1fd8d07f441094e170bf900220');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedNeckArt['neck-wall-posture'])).digest('hex'), '2fc3778ca7ee64e4737685f546ac7f7d8e4076961e62e436561f91a0e7fbe129');
  const reviewedPhaseSrc = '/exercise-visuals/detail/knee-wall-squat/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + reviewedPhaseSrc)).digest('hex'), 'b28e02bee4bf8b8a63075747b4555c9d9b524d8f911f0a6d1b194769a4ac9fdc', 'human-reviewed reusable phase art');
  assert.equal(createHash('sha256').update(readFileSync('public/exercise-visuals/detail/knee-wall-squat/shallow-alternative.webp')).digest('hex'), '1c3a3cc82df90dcc44b7ceeb20ebc6e9fdeb7d0a18dd70f273fe61315c7519c2', 'wall squat adjustment remains the exact shallow option');
  // Responsive derivatives never replace either exact approved original.
  const wallSquatResponsiveAssets = [
    ["breathing-style-v2-640w.webp", "dac93103715246d7c2f23bd03cf9e2dc265a938302454823a4792c1a1455f9f1", 149844],
    ["breathing-style-v2-1280w.webp", "75875294e74ae84d019a39fd73a6f2db52cc92152c45e1fd16b82be47250b703", 644800],
    ["shallow-alternative-640w.webp", "ea3273ea65f20babd16662cbe33615563fa5b86d7609dbe8e6ec7c8404fc25dc", 145060],
    ["shallow-alternative-1280w.webp", "856207f10b2d9aadf6b69f4eb870d8000df9203432d9ffb0ae530f895c2b033e", 640034],
  ];
  for(const [file,hash,size] of wallSquatResponsiveAssets){
    const bytes=readFileSync('public/exercise-visuals/detail/knee-wall-squat/'+file);
    assert.equal(bytes.subarray(8,12).toString(),'WEBP');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,file);
    assert.equal(bytes.length,size,file);
    assert(bytes.length<(file.includes('-640w')?160000:650000),'bounded responsive image');
    assert(bytes.includes(Buffer.from('VP8L')),'lossless resized WebP chunk');
  }
  const responsiveSet = src => [640,1280].map(w=>src.slice(0,-5)+'-'+w+'w.webp '+w+'w').concat(src+' 1774w').join(', ');
  const approvedBalanceArt = {'ankle-single-leg-stand': '/exercise-visuals/detail/ankle-single-leg-stand/breathing-style-v2.webp', 'ankle-single-leg-reach': '/exercise-visuals/detail/ankle-single-leg-reach/breathing-style-v2.webp'};
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedBalanceArt['ankle-single-leg-stand'])).digest('hex'), '8c1aff58c0abd688099ce89f41a23516f838d98b51bd4094f23548121b96d5b6', 'exact owner-reviewed balance art');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedBalanceArt['ankle-single-leg-reach'])).digest('hex'), 'cdca96d0acf890e842829f5e8dfed2394c7a7699807c6bb7ffd21eb988b36d59', 'exact owner-reviewed balance art');
  const approvedAnkleArt = {"ankle-circles":"/exercise-visuals/detail/ankle-circles/breathing-style-v2.webp","ankle-alphabet":"/exercise-visuals/detail/ankle-alphabet/breathing-style-v2.webp","ankle-calf-raise":"/exercise-visuals/detail/ankle-calf-raise/breathing-style-v2.webp"};
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedAnkleArt['ankle-circles'])).digest('hex'), '029c0fef1a2f014a70098481ab6d62429aafcc45345276bd772d80d1b5176146');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedAnkleArt['ankle-alphabet'])).digest('hex'), 'a7a27421aa9efe3fd91f51903a6bbe68704c651a0eca5534444b0231f0d231b1');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedAnkleArt['ankle-calf-raise'])).digest('hex'), '69d61dc68e43d315e5828a9714b383256ae64698fde7185890dee4d54ec43bf9');
  const reviewedCalfSrc = '/exercise-visuals/detail/knee-calf-raise/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + reviewedCalfSrc)).digest('hex'), '9cbcf4a1744259a33df9a971c2bd3ebccf2d03ce3cf6b5145892bb46f12700dd', 'human-reviewed reusable phase art');
  const rollerArt = {
    'catalog-quadriceps-foam-roller': ['b112da59237c94519e4cb9ed8bef26ffb7cbe15956790099d1cf943abcced115','5c89474e2247c475899ff7e28c61f6e2f20d39b82d2fd04c015b654f207eb5ae'],
  };
  const rollerSrc = id => '/exercise-visuals/detail/' + id + '/breathing-style-v1.webp';
  for (const [id, [webp, png]] of Object.entries(rollerArt)) {
    assert.equal(createHash('sha256').update(readFileSync('public' + rollerSrc(id))).digest('hex'), webp);
    assert.equal(createHash('sha256').update(readFileSync('public/exercise-visuals/movements/' + id + '.png')).digest('hex'), png);
  }
  const approvedSoleusArt = {"ankle-gastrocnemius-stretch":"/exercise-visuals/detail/ankle-gastrocnemius-stretch/breathing-style-v2.webp","ankle-soleus-stretch":"/exercise-visuals/detail/ankle-soleus-stretch/breathing-style-v2.webp","ankle-seated-soleus-raise":"/exercise-visuals/detail/ankle-seated-soleus-raise/breathing-style-v2.webp"};
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedSoleusArt['ankle-gastrocnemius-stretch'])).digest('hex'), '916b35fefc2c99576f44c3ca53c9a5a44ea9865df4e1d20bf2d7963d8d235208');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedSoleusArt['ankle-soleus-stretch'])).digest('hex'), '89e986abcdc92750a6688bc50a2a9066e8d221d93ccb007d63377180b2a4a58f');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedSoleusArt['ankle-seated-soleus-raise'])).digest('hex'), '9b3d7811c6002157ebd0cdcc7c460c6c0baacd1643bed5d3c2196483835da7f2');
  const legExtensionStyleSrc = '/exercise-visuals/detail/catalog-leg-extension/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + legExtensionStyleSrc)).digest('hex'), 'db004359ebad561ac1649a61dbd6b96c20b311a7f9ca09c4bec91c87926a1b74', 'human-reviewed machine leg extension display art');
  const approvedNeckRotationSrc = '/exercise-visuals/detail/neck-rotation-stretch/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedNeckRotationSrc)).digest('hex'), '51046cba1fec30f390f755faccb8c0efa5244b19f5442bb9bd5bebac08eaa0b6');
  const approvedUpperArt = {
    'shoulder-flexion': '/exercise-visuals/detail/shoulder-flexion/breathing-style-v2.webp',
    'shoulder-neck-thoracic-extension-chair': '/exercise-visuals/detail/shoulder-neck-thoracic-extension-chair/breathing-style-v2.webp',
    'upper-trap-stretch': '/exercise-visuals/detail/upper-trap-stretch/breathing-style-v2.webp',
  };
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedUpperArt['shoulder-flexion'])).digest('hex'), 'd935bcc4651ae45105aa8d52331fe0fce9a2bb0a4552f2b52be3fea133359a44');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedUpperArt['shoulder-neck-thoracic-extension-chair'])).digest('hex'), 'f6a53e95e38b655cea40555917a1458ddaf7ff5546210949f89deb9b5dd69fb3');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedUpperArt['upper-trap-stretch'])).digest('hex'), 'ab095bccc3fe9f903d7db031619c1cd35a633c07f781a97a38fced5809de8854');
  const approvedHipArt = {
    'hip-flexion-seated': '/exercise-visuals/detail/hip-flexion-seated/breathing-style-v2.webp',
    'catalog-rear-foot-elevated-split-squat': '/exercise-visuals/detail/catalog-rear-foot-elevated-split-squat/breathing-style-v2.webp',
    'catalog-worlds-greatest-stretch': '/exercise-visuals/detail/catalog-worlds-greatest-stretch/breathing-style-v2.webp',
  };
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedHipArt['hip-flexion-seated'])).digest('hex'), '4fd6b2a5105eaf8d8f2f238e4a4e06986969c6ced2a4096b9f70fc9129532be1');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedHipArt['catalog-rear-foot-elevated-split-squat'])).digest('hex'), 'b32bc104c3ece3e8aac906468446b9440a55c4ba7482cd972b892e1ab668d512');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedHipArt['catalog-worlds-greatest-stretch'])).digest('hex'), '37ae6344f0e5ac501af73f6984c21a7be5c957f4a7a96e8d157f103dccda955c');
  const approvedPullArt = { 'pec-doorway-stretch': '/exercise-visuals/detail/pec-doorway-stretch/breathing-style-v2.webp', 'catalog-dip': '/exercise-visuals/detail/catalog-dip/breathing-style-v2.webp', 'catalog-lat-pulldown': '/exercise-visuals/detail/catalog-lat-pulldown/breathing-style-v2.webp' };
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedPullArt['pec-doorway-stretch'])).digest('hex'), '59a30eac0b1f93b7d3905f43e2100dcc22e515ce569f71ad5e7961acd04fec2b');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedPullArt['catalog-dip'])).digest('hex'), 'f231e9ae1ddc59ddf0df89216df7f335d83d4bab85f9b16c5817eefc7bc38ee6');
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedPullArt['catalog-lat-pulldown'])).digest('hex'), '8f58e271cf8b55549dcd787b3e03d76b6ac9b5a99788c7727c82be7b625e3f79');
  const approvedHamCurlSrc = '/exercise-visuals/detail/knee-hamstring-curl/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedHamCurlSrc)).digest('hex'), '0acc7f17d6c2c660f193839ea2c40836c6988690d7f174ba38bdab89af188955', 'human-reviewed supported standing hamstring-curl display art');
  const approvedSerratusSrc = '/exercise-visuals/detail/shoulder-neck-serratus-wall-push/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedSerratusSrc)).digest('hex'), '837c4ed4e028af9a0a754636cec673ae3784ac0594b3ac72778360a7990e0fd6');
  const approvedArmSwingsSrc = '/exercise-visuals/detail/shoulder-standing-arm-swings/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedArmSwingsSrc)).digest('hex'), 'b41e52655dca10c589e92c665afc5712c17c52d0d8171f4d661f57a9b9cdb60b');
  const approvedKneeRiceSrc = '/exercise-visuals/detail/knee-rice-care/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedKneeRiceSrc)).digest('hex'), '8f8f8bbd29349cb13789ee1fd5f1d643febc2cb74b77537d28f2f9e509fdf15a');
  const approvedGluteBridgeSrc = '/exercise-visuals/detail/glute-bridge/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedGluteBridgeSrc)).digest('hex'), 'd4bfe7d761cb2f496121c621a1bcb6cc03b1b765caea3e8997f97a5bea5d90ca');
  const reviewedStraightLegSrc = '/exercise-visuals/detail/knee-straight-leg-raise/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + reviewedStraightLegSrc)).digest('hex'), 'a1e29727ff9877903de26eaac30c51ffaa6cadc4a3e1c0a34ba7432be15cb1a9');
  const approvedLowBandRowSrc = '/exercise-visuals/detail/shoulder-neck-band-row-low/breathing-style-v2.webp';
  assert.equal(createHash('sha256').update(readFileSync('public' + approvedLowBandRowSrc)).digest('hex'), 'a8370ac5ccbe25b7b82fc4e5b1abcaf89d79d3681954b424d5e63b6df2e54b91', 'human-reviewed seated elastic-band row display art');
  const frozenDisplaySrc = id => id === 'shoulder-neck-band-row-low' ? approvedLowBandRowSrc : id === 'knee-straight-leg-raise' ? reviewedStraightLegSrc : id === 'glute-bridge' ? approvedGluteBridgeSrc : id === 'knee-rice-care' ? approvedKneeRiceSrc : id === 'shoulder-standing-arm-swings' ? approvedArmSwingsSrc : id === 'shoulder-neck-serratus-wall-push' ? approvedSerratusSrc : id === 'knee-hamstring-curl' ? approvedHamCurlSrc : Object.hasOwn(approvedPullArt, id) ? approvedPullArt[id] : Object.hasOwn(approvedHipArt, id) ? approvedHipArt[id] : Object.hasOwn(approvedUpperArt, id) ? approvedUpperArt[id] : id === 'neck-rotation-stretch' ? approvedNeckRotationSrc : Object.hasOwn(approvedBalanceArt, id) ? approvedBalanceArt[id] : id === 'catalog-leg-extension' ? legExtensionStyleSrc : Object.hasOwn(approvedSoleusArt, id) ? approvedSoleusArt[id] : Object.hasOwn(rollerArt, id) ? rollerSrc(id) : Object.hasOwn(approvedAnkleArt, id) ? approvedAnkleArt[id] : Object.hasOwn(approvedNeckArt, id) ? approvedNeckArt[id] : id === 'knee-wall-squat' ? reviewedPhaseSrc : id === 'knee-calf-raise' ? reviewedCalfSrc : id === 'catalog-bench-press' ? benchStyleSrc : id === 'catalog-side-squat' ? '/exercise-visuals/detail/catalog-side-squat/breathing-style-v2.webp' : id === 'catalog-seated-row' ? seatedRowStyleSrc : pilotSrc(id);
  assert.equal(createHash('sha256').update(readFileSync('public' + seatedRowStyleSrc)).digest('hex'), 'e86a25d09ed5a4ffac4b15701b851a59cbd001149c8a656b3a191f5f2f22a73c', 'seated row style v2');
  for (const [id, [canonical, webpHash, activePngHash]] of Object.entries(frozenPilot)) {
    for (const [path, hash] of [['public' + pilotSrc(id), webpHash], ['public/exercise-visuals/movements/' + canonical + '.png', activePngHash]]) {
      assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), hash, path);
    }
  }
  assert.equal(createHash('sha256').update(readFileSync('docs/visual-qa/frozen-references/benchPress.png')).digest('hex'), '3412e6a3be607b8c561d861fd00cbe48b07ec94084ff92cdcc421bf0dff1008a', 'historical bench remains distinct');
  assert.equal(createHash('sha256').update(readFileSync('docs/visual-qa/frozen-references/shoulderPress.png')).digest('hex'), 'ea121e2bf5b16c54a6791cbf44abcd08f9b6ecf2d1f0065861d0e972058cc9aa', 'historical shoulder press remains distinct');
  for (const [url, digest] of [
    [chinStart, 'b55cd389a66e4b7bc82eaa803a553da74bac8b33a75c4567c275c91973159f9e'],
    [chinFinish, '0c19a7f027326d9803df614a830c9849aa1e59811241389392bf524a5d2a7dbc'],
    [chinOriginal, '6f36f6a38cd46cc931a1ffe94806fd91c56d5ee115c534a89eb2a45e4bfa02fb'],
    ['/exercise-visuals/detail/shoulder-neck-chin-tuck/fallback.webp', '2b49463c461197b506e069e8a6572a78ee389544e9de4b5e507619705ac74305'],
    ['/exercise-visuals/detail/hip-sit-to-stand/fallback.webp', '30e39d9302d9cc93684e304759ce38d886d18c37c8cb0d4706134164696c815f'],
    ['/exercise-visuals/detail/hip-sit-to-stand/sit.webp', '0965e844df82ce4cd6cf7b04538935c7bfbab89ba94eb33afaf727d58e17bf3a'],
    ['/exercise-visuals/detail/hip-sit-to-stand/stand.webp', '9c18459efa76c6e89862e59c0ce53727c5487264d5e5f958e4847db6c89ce635'],
    ['/exercise-visuals/movements/hip-sit-to-stand.png', 'bb317844b30d6886ba777d9576f7742001c20cd70d48a1248241cde01fb822b5'],
    ['/exercise-visuals/detail/shoulder-flexion/legacy.webp', 'dbc3141b3ba45fa12d4ff74f88234fa2393d53135108b85d191c1ec289196c1a'],
    ['/exercise-visuals/detail/hip-abduction/legacy.webp', 'bffd452ddb7447207ead664a21daabf5b6aa5b6ea41799746623fbe3ecff469c'],
    ['/exercise-visuals/movements/shoulder-flexion.png', '97b033fbe2f86b3701aaa02db143190526f775064af344c8d37f54fb4af75dee'],
    ['/exercise-visuals/movements/hip-abduction.png', '4372b50f64cba101018ddb08367ffbed1ee6870ce0b3b0f8ee54c3ae72da3435'],
    ['/exercise-visuals/detail/shoulder-external-rotation-band/legacy.webp', '46289a0f27d734a386380361db32341329b3efa8cf7c378a81d621a3fc223af8'],
    ['/exercise-visuals/movements/shoulder-external-rotation-band.png', 'be49006946a8544631f0f76f64fb885180d818242d05929e2376ee9d0992fbe6'],
    ['/exercise-visuals/detail/shoulder-standing-arm-swings/legacy.webp', '9eadefe8408819bbbf5cacc2eef32ea0137467b87691cb1e72f6cd88dbf75b53'],
    ['/exercise-visuals/movements/shoulder-standing-arm-swings.png', 'c58d883efd436cdfd44093c7dcef3df2203efd9f03fcf674a17f36276f56b8df'],
    ['/exercise-visuals/detail/shoulder-internal-rotation-band/legacy.webp', '5540f04b8c0b55490fbf3fa562930414302d623de2ea8ea2e4fae012679202a2'],
    ['/exercise-visuals/movements/shoulder-internal-rotation-band.png', 'ab635955eeb541152129df0cb9feee0fc5d9134ccedf10c7d42f6fe8aa24ca99'],
    ['/exercise-visuals/detail/shoulder-scapular-squeeze/legacy.webp', '5c715d17471da785499e1ad5133eacdadc0153143c26f448d267f35928c5dd11'],
    ['/exercise-visuals/movements/shoulder-scapular-squeeze.png', 'e810a3f4853a4b6143599309d41cf5c6b2b12292796214bc21811a5ec41c7620'],
    ['/exercise-visuals/detail/ankle-gastrocnemius-stretch/legacy.webp', '2c5bf3fc4873c748efb5ba21e7b907f39a320f14cb25919865fa1de3c9208966'],
    ['/exercise-visuals/movements/ankle-gastrocnemius-stretch.png', '4f57ab3a0e4a7db15fb6d6be414fe60724e64ebf726e31b5db239f6f908cd272'],
    ['/exercise-visuals/detail/knee-straight-leg-raise/legacy.webp', 'a0d82560ba2bf0281ac327ed7cf08e037f645d2c92c8e3d8ccaa6fac1264a93e'],
    ['/exercise-visuals/movements/knee-straight-leg-raise.png', '86e95d3dd561da9cf9dee07f3d1853ef79d6bc89dc61139dacd9af09de636b8f'],
    ['/exercise-visuals/detail/knee-wall-squat/legacy.webp', 'ce17e512cf11bcb1f7bd3d3c8ed1067676deed9573c03b5af803fac5e9293681'],
    ['/exercise-visuals/movements/knee-wall-squat.png', '52515c4aa218a79b21cae2ccb429e605ebda843dedee405445520a89f789aadf'],
    ['/exercise-visuals/detail/knee-hamstring-curl/legacy.webp', 'ca41804b6c8de67d0a231b9cd43145af884ec768f56b7aa934e0f01c7eeff1d7'],
    ['/exercise-visuals/movements/knee-hamstring-curl.png', '1d054dd6d9601a210b2719c89e51358b737a954661d621c428c5521d51c8ab9f'],
    ['/exercise-visuals/detail/hip-flexion-seated/legacy.webp', 'cddb209bb84bda2100308b0509f4888f84a8e88426de6369029133e3fcccb0c5'],
    ['/exercise-visuals/movements/hip-flexion-seated.png', '0c2437b43cc0dda82f37c65c7b11aefb00256a488c6550fd91bd0503f3c442cf'],
    ['/exercise-visuals/detail/glute-bridge/legacy.webp', '9c2d632a49405f9d950fa9a71b9a95298efefdbb2a24a0569e2497f15521c0e3'],
    ['/exercise-visuals/movements/glute-bridge.png', 'fe7d868f16fb8caf2681aa0bd69e1203f9ef21fdb179799864d22e8027ae23e1'],
    ['/exercise-visuals/detail/ankle-single-leg-stand/legacy.webp', '0af46aa1a9a172a9232608078b691d0724471490a4788ba65f2194532a4d430b'],
    ['/exercise-visuals/movements/ankle-single-leg-stand.png', '9e9c338a5a7b83d62fe0ce882d2408f1034829d9416798e52057fbc375367a74'],
    ['/exercise-visuals/detail/ankle-calf-raise/legacy.webp', '8f731a488157ec3b97c288cf85b69cea0b2975e620a92c27a9792374df94b94b'],
    ['/exercise-visuals/movements/ankle-calf-raise.png', 'd8907fb90965d4f2dc896caf14b0b0e7572f3b34752df144217aa85b1fedb011'],
    ['/exercise-visuals/detail/ankle-single-leg-reach/legacy.webp', '7bb0670fdbe3aacbb9964d82bf952b53d08a42aae6b813eb3830b7f92c58175d'],
    ['/exercise-visuals/movements/ankle-single-leg-reach.png', 'e2f688ee2441fc17fd5c6f04f9230a15f94adef1451681424a8d1a6044eaf39a'],
    ['/exercise-visuals/detail/upper-trap-stretch/legacy.webp', '2ed62b2960c358d7e89db657fe4ba603622a22f55832c80ef6764150a0a03081'],
    ['/exercise-visuals/movements/upper-trap-stretch.png', 'a103eba1a976f6d24464def0ec0ec54ee852c93accd9a448d3034fb204c1bfff'],
    ['/exercise-visuals/detail/neck-rotation-stretch/legacy.webp', '23a87fdda9fe638e7a07d77449b688440cade9cd433415438da1600774fd573c'],
    ['/exercise-visuals/movements/neck-rotation-stretch.png', 'ffa2e1427296b5fbdd2b8fb1b644a98bd928a15205ff9f931f00d7c531ad4fc3'],
    ['/exercise-visuals/detail/shoulder-wall-slide/legacy.webp', '55a9b31297648cd740089f97595d9cd6b1498b990cdc0f4eebc786b8ef5f4c14'],
    ['/exercise-visuals/movements/shoulder-wall-slide.png', '79fee858c90bea3aa2daa5e7b4294b0df0318b87a648a91d6f96e9b9d6dba510'],
    ['/exercise-visuals/detail/shoulder-neck-band-row-low/legacy.webp', 'a0854b1c3e6dc1603057101c5d839408ffcfb9e05d9213f04f6d4eb4d037a658'],
    ['/exercise-visuals/movements/shoulder-neck-band-row-low.png', '470dc1022f84736d928ebe89df4bc9daad4b1f0293e475fb41125826d4bfa13e'],
    ['/exercise-visuals/detail/knee-calf-raise/legacy.webp', '98ab53170a0c1777c2b280a5abe8db51147a0c3f2b9bf2ad63970e8e963b44c7'],
    ['/exercise-visuals/movements/knee-calf-raise.png', 'c6d08505109829736d8a7e5b78a0106527faeb0b5616e63af712aae1421ac1dd'],
    ['/exercise-visuals/detail/ankle-circles/legacy.webp', 'b761e56763689a11e5d534ed64193cc797cdbbc2768400ab6c4babfbb3a8361a'],
    ['/exercise-visuals/movements/ankle-circles.png', 'fd6f0ccf05cc8e6b7a1de5058e37ab10524238c9809cc3d9c66b439d07694ffc'],
    ['/exercise-visuals/detail/ankle-alphabet/legacy.webp', 'ee7501de4426803d83ba090de082164400f63301bf997e5dedba87ba5b4e11ca'],
    ['/exercise-visuals/movements/ankle-alphabet.png', '0b7e507ac98f9bfa4993e14643160853412c9f9370af7065aa4c6736bad274b7'],
    ['/exercise-visuals/detail/ankle-band-inversion-eversion/legacy.webp', '8b0ce27cb3e1d74ffdea1442222f8055707368733ff77c4d6bd18cdbaa244144'],
    ['/exercise-visuals/movements/ankle-band-inversion-eversion.png', 'b2191d17047418599037071c5ade9b685fd73dc6fe3eba8a1ccbaf596482ba8c'],
    ['/exercise-visuals/detail/ankle-soleus-stretch/legacy.webp', 'be3c2d8929958aeed2ab2204c280fdf79516a3f6394368d1e28d4bd7a9666001'],
    ['/exercise-visuals/movements/ankle-soleus-stretch.png', '141ada7658cabafb55a9eb19d5a949c858a20bb358fec2df83b7de1afb2234b6'],
    ['/exercise-visuals/detail/ankle-seated-soleus-raise/legacy.webp', 'e0b1f681a9658d08ee7432df6248d2ecd6e1c258047f4be45c2435690ed21d2d'],
    ['/exercise-visuals/movements/ankle-seated-soleus-raise.png', '268eb3124c1d4cacc24e7819997c49965a74299bef6e0fad289ac508f54161fa'],
    ['/exercise-visuals/detail/neck-isometric/legacy.webp', 'ff4aab19bc002982d37702bf11d70bd9ca77fb71c53baf69417cfe590deda93c'],
    ['/exercise-visuals/movements/neck-isometric.png', '962c7426340cb962e1e93a0c0ece7e8839140606534f7681fc0e3a63d43d6917'],
    ['/exercise-visuals/detail/neck-heat-relax/legacy.webp', 'eef7dc2a1677107b704345801ab22728fe5d257bc91e2946c3b5621068f32b1c'],
    ['/exercise-visuals/movements/neck-heat-relax.png', '14edfe6125bb6ccf37607e33298beb13e60f9f188fe61473929174882ebcf88b'],
    ['/exercise-visuals/detail/neck-wall-posture/legacy.webp', '9b6acffd308c246173d67938749d5b1cbed817d696d7882ec5de7fa8228bc21c'],
    ['/exercise-visuals/movements/neck-wall-posture.png', '46e355feca9a21d2bf9f5b0230c20cf7aa97aa07aae0821c538cbae490f1137a'],
    ['/exercise-visuals/detail/pec-doorway-stretch/legacy.webp', 'f592573add9013645b0b9689c7b94a5070f86e0615b2f4ba6b02de8ceaa289fd'],
    ['/exercise-visuals/movements/pec-doorway-stretch.png', '10afb0ef9064956f40bfaad292a15e6d26d1dee7468512a805684ab6521a50fb'],
    ['/exercise-visuals/detail/knee-rice-care/legacy.webp', '116056abfbc1f7a235db11d59acac6e524694c25609c935a40302cb76d35a4f8'],
    ['/exercise-visuals/movements/knee-rice-care.png', '5fe78372f0749422be8b858f9f9f42e0f9e3fd25507e745c9111e1c115cd3011'],
    ['/exercise-visuals/detail/hip-clamshell/legacy.webp', 'bfbf05c7f26dc61c53698325ff664dae0cc41cf7dd494f0c082c46c65f516bee'],
    ['/exercise-visuals/movements/hip-clamshell.png', 'c968a6dc781f2374cfb39dcf3236441c8a022db0182e1a512b730525588b1884'],
    ['/exercise-visuals/detail/shoulder-neck-thoracic-extension-chair/legacy.webp', '22a5df34566ac004218e680f0224259aa44d56a18c7423bbe5e21c9858732a7d'],
    ['/exercise-visuals/movements/shoulder-neck-thoracic-extension-chair.png', '32bc9e88d56144554159f2c4c0ff377ea363540d38d6ef076e985bbb319bf9c1'],
    ['/exercise-visuals/detail/shoulder-neck-serratus-wall-push/legacy.webp', '32d04df3169a7b587c5928a6a9b24b6a6e595924bfec63e4583f49e857a16159'],
    ['/exercise-visuals/movements/shoulder-neck-serratus-wall-push.png', 'af3b49912495538098662a47dc1c4bc949fcb7f5c65c4de0a4777bda3ab753d7'],
    ['/exercise-visuals/detail/catalog-side-squat/breathing-style-v2.webp', 'a89e89204be881645aa21aae38db2d7d513fc58707ded54033aa5c13029051fc'],
    ['/exercise-visuals/detail/catalog-side-squat/breathing-style-v1.webp', '58a6093762a26ece5c9870459270a06a2e22a46f7f3ebd2574d4af0a5697c934'],
    ['/exercise-visuals/detail/catalog-side-squat/legacy.webp', '7a07b0376d0dea5a060e21e09f2c99efda8298f27654c9150a6eca848874880f'],
    ['/exercise-visuals/movements/catalog-side-squat.png', '3eafbba84a9ca9d5a1baaeffc962f772aee276623838cc75eaebb4fa041e5ee7'],
    ['/exercise-visuals/detail/catalog-rear-foot-elevated-split-squat/legacy.webp', '13c15087e71bfea3de1e7c1e4f8ec2932cf5fb798933e39bef17d854c8ea3970'],
    ['/exercise-visuals/movements/catalog-rear-foot-elevated-split-squat.png', 'dc680a9efa202e930e33e7e3d1ea292ff5a952ecdaf5a53d7e6b51984050fa1b'],
    ['/exercise-visuals/detail/catalog-worlds-greatest-stretch/legacy.webp', 'bd84b582bd6e71c1be9ea46ec188ca6aa39a0077b35f99c796f84d3b13e7af7a'],
    ['/exercise-visuals/movements/catalog-worlds-greatest-stretch.png', 'e56a03e5ed57bd48325bf88ad1938fa8d0997ca6fb5d713d52aa8323106caadf'],
  ]) {
    assert.equal(createHash('sha256').update(readFileSync('public' + url)).digest('hex'), digest, 'existing and fallback asset bytes: ' + url);
  }
  assert(!existsSync('public/exercise-visuals/hip-sit-to-stand.svg'), 'obsolete second pose asset stays removed');
  assert(!readFileSync('src/components/ExerciseIdentityVisual.tsx', 'utf8').includes('/hip-sit-to-stand.svg'), 'no legacy pose fallback remains');
  const entry = join(temporary, 'entry.tsx');
  writeFileSync(entry, `
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '../src/services/i18n';
import ExerciseCard from '../src/components/ExerciseCard';
import ExerciseIdentityVisual from '../src/components/ExerciseIdentityVisual';
import ExerciseDetailPage from '../src/pages/ExerciseDetailPage';
import ExerciseDetailArtFallback from '../src/components/ExerciseDetailArtFallback';
export { exercises } from '../src/data/exercises';
export function renderDetailFallback(id) { return renderToStaticMarkup(<I18nProvider><ExerciseDetailArtFallback id={id} /></I18nProvider>); }
export function renderCard(exercise) { return renderToStaticMarkup(<MemoryRouter><I18nProvider><ExerciseCard exercise={exercise} /></I18nProvider></MemoryRouter>); }
export function renderLibrarySearchCard(exercise) { return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercises?mode=all&view=search&q=YTW']}><I18nProvider><ExerciseCard exercise={exercise} /></I18nProvider></MemoryRouter>); }
export function renderLibraryCard(exercise) { return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercises?mode=all']}><I18nProvider><ExerciseCard exercise={exercise} /></I18nProvider></MemoryRouter>); }
export function renderDetail(exercise) { return renderToStaticMarkup(<MemoryRouter initialEntries={['/exercise/'+exercise.id+'?mode=all']}><I18nProvider><Routes><Route path="/exercise/:exerciseId" element={<ExerciseDetailPage />} /></Routes></I18nProvider></MemoryRouter>); }
export function renderIdentity(exercise, compact=false) { return renderToStaticMarkup(<I18nProvider><ExerciseIdentityVisual exercise={exercise} compact={compact} /></I18nProvider>); }
export function renderLog(exercise) { return renderToStaticMarkup(<I18nProvider><ExerciseIdentityVisual log={{exerciseId:exercise.id,title:'Stored title',bodyArea:exercise.bodyArea}} compact /></I18nProvider>); }
export function renderMissing() { return renderToStaticMarkup(<I18nProvider><ExerciseIdentityVisual log={{exerciseId:'removed-exercise',exerciseTitle:'Legacy exercise',bodyArea:'hip'}} /></I18nProvider>); }
`);
  const result = await build({configFile:false,logLevel:'silent',esbuild:{jsx:'automatic'},build:{ssr:entry,write:false}});
  const chunks = Array.isArray(result) ? result[0].output : result.output;
  const output = join(temporary,'entry.mjs');
  writeFileSync(output,chunks.find(item=>item.type==='chunk').code);
  const app = await import(pathToFileURL(output));
  const values = new Map();
  globalThis.window={localStorage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}};
  for (const exercise of app.exercises) {
    if (exercise.dosageStatus === 'unspecified') {
      assert.equal(exercise.catalogOnly, true, 'unspecified dose is catalog-only');
      for (const field of ['sets', 'reps', 'holdSeconds', 'restSeconds']) assert.equal(exercise[field], 0);
    }
  }
  const captionLabels = {
    'shoulder-neck-thoracic-extension-chair': { en: ["Sit upright", "Gently extend upper back"], 'zh-TW': ["坐直", "上背輕伸展"] },
    'shoulder-neck-serratus-wall-push': { en: ["Relax shoulder blades", "Push shoulder blades apart"], 'zh-TW': ["肩胛放鬆", "肩胛向前推開"] },
    'pec-doorway-stretch': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'knee-rice-care': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'hip-clamshell': { en: ["Knees together", "Open upper knee"], 'zh-TW': ["膝蓋合攏", "上側膝蓋打開"] },
    'neck-isometric': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'neck-heat-relax': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'neck-wall-posture': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'ankle-soleus-stretch': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'ankle-seated-soleus-raise': { en: ["Heels down", "Raise heels"], 'zh-TW': ["腳跟著地", "腳跟抬起"] },
    'shoulder-scapular-squeeze': { en: ["Relax shoulders", "Draw shoulder blades back"], 'zh-TW': ["放鬆肩膀", "肩胛向後收"] },
    'ankle-gastrocnemius-stretch': { en: ["Hold"], 'zh-TW': ["維持姿勢"] },
    'ankle-circles': { en: ["Toes up", "Rotate foot down"], 'zh-TW': ["腳尖朝上", "腳掌轉向下方"] },
    'ankle-alphabet': { en: ["Toes up", "Move foot diagonally"], 'zh-TW': ["腳尖朝上", "腳掌斜向移動"] },
    'ankle-band-inversion-eversion': { en: ["Turn sole inward", "Turn sole outward"], 'zh-TW': ["腳掌內翻", "腳掌外翻"] },
  };
  let comparisons=0;
  for(const language of ['zh-TW','en']) {
    values.set('rehab.language.v1',language);
    for (const id of ['shoulder-neck-chin-tuck', 'hip-sit-to-stand']) {
      const fallback = app.renderDetailFallback(id);
      assert.deepEqual([...fallback.matchAll(/<img[^>]*src="([^"]+)"/g)].map(match => match[1]), [
        '/exercise-visuals/detail/' + id + '/fallback.webp',
      ], id + ': detail fallback must render only the lossless WebP');
      assert(fallback.includes('width="320" height="184"'), 'fallback keeps the original 40:23 geometry');
      assert(!fallback.includes('data-chin-direction'), 'phase cues are absent on fallback');
    }
    for(const exercise of app.exercises) {
      const card=app.renderCard(exercise);
      const source=card.match(/<img[^>]*src="([^"]+)"/)?.[1];
      const browse = app.renderLibraryCard(exercise);
      const images = [...browse.matchAll(/<img[^>]*src="([^"]+)"/g)].map(item => item[1]);
      const losslessBridge = ['hip-abduction', 'shoulder-external-rotation-band', 'shoulder-internal-rotation-band', 'shoulder-wall-slide'].includes(exercise.id) ? '/exercise-visuals/detail/' + exercise.id + '/legacy.webp' : null;
      const captionedWebp = Object.hasOwn(captionLabels, exercise.id) && exercise.id !== 'knee-rice-care' && exercise.id !== 'shoulder-neck-serratus-wall-push' && !Object.hasOwn(approvedPullArt, exercise.id) && !Object.hasOwn(approvedUpperArt, exercise.id) && !Object.hasOwn(approvedNeckArt, exercise.id) && !Object.hasOwn(approvedSoleusArt, exercise.id) && !Object.hasOwn(approvedAnkleArt, exercise.id)
        ? '/exercise-visuals/detail/' + exercise.id + '/legacy.webp' : null;
      const approvedFrames = exercise.id === 'hip-sit-to-stand'
        ? ['sit.webp', 'stand.webp'].map(name => '/exercise-visuals/detail/hip-sit-to-stand/' + name)
        : exercise.id === 'shoulder-neck-chin-tuck' ? [chinStart, '/exercise-visuals/detail/shoulder-neck-chin-tuck/chin-retract.webp'] : null;
      const ytwCatalog = exercise.id === 'catalog-prone-ytw' ? [ytwFolder + 'y.webp'] : null;
      assert.deepEqual(images, ytwCatalog ?? approvedFrames ?? (losslessBridge ? [losslessBridge] : captionedWebp ? [captionedWebp] : source ? [source] : []), `exact catalog art for ${exercise.id}, ${language}`);
      assert.equal(browse.includes('data-catalog-webp'), approvedFrames !== null || losslessBridge !== null || ytwCatalog !== null);
      assert.equal(browse.includes('data-catalog-frame-pair'), approvedFrames !== null);
      assert(!card.includes('data-catalog-frame-pair'));
      const detail = app.renderDetail(exercise);
      assert(![card, browse, detail].some(markup => markup.includes('data-heel-lift-cue')), 'heel lift cue requires decoded artwork; absent in static markup');
      const bench = exercise.id === 'catalog-bench-press';
      assert.equal(detail.includes('data-bench-angle="default"'), bench, 'only bench detail has an alternate-angle control');
      assert(![detail, browse, card].some(markup => markup.includes(benchAlternateSrc)), 'alternate angle is never requested by the initial markup');
      assert(![browse, card].some(markup => markup.includes('data-bench-angle')), 'library and other cards are default-only');
      if (bench) {
        const figure = detail.match(/<figure[^>]*data-bench-angle="default"[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? '';
        assert.equal((figure.match(/<button\b/g) ?? []).length, 1, 'one native toggle in bench detail');
        assert(figure.includes(language === 'en' ? 'Oblique view' : '斜視圖'));
        assert.match(figure, /aria-controls="[^"]+"/);
        assert(figure.includes('role="status"'), 'angle failures have an announcement region');
        const search = app.renderLibrarySearchCard(exercise);
        for (const [surface, markup] of [['library', browse], ['search', search], ['detail', detail]]) {
          assert(markup.includes('srcSet="' + benchStyleSrc + '"'), surface + ': earlier #438 side view remains the default');
          assert(markup.includes('src="' + source + '"'), surface + ': canonical bench PNG remains the fallback');
          assert(!markup.includes(pilotSrc(exercise.id)), surface + ': the historical frozen-equivalent remains preserved, not the selected view');
          assert(!markup.includes(benchAlternateSrc), surface + ': oblique view cannot request before opt-in');
        }
      }
      const frozen = exercise.id === 'shoulder-neck-band-row-low' ? [exercise.id] : exercise.id === 'knee-straight-leg-raise' ? [exercise.id] : exercise.id === 'glute-bridge' ? [exercise.id] : exercise.id === 'knee-rice-care' ? [exercise.id] : exercise.id === 'shoulder-standing-arm-swings' ? [exercise.id] : exercise.id === 'shoulder-neck-serratus-wall-push' ? [exercise.id] : exercise.id === 'knee-hamstring-curl' ? [exercise.id] : Object.hasOwn(approvedPullArt, exercise.id) ? [frozenPilot[exercise.id]?.[0] ?? exercise.id] : Object.hasOwn(approvedHipArt, exercise.id) ? [exercise.id] : Object.hasOwn(approvedUpperArt, exercise.id) ? [exercise.id] : exercise.id === 'neck-rotation-stretch' ? [exercise.id] : Object.hasOwn(approvedSoleusArt, exercise.id) ? [exercise.id] : Object.hasOwn(rollerArt, exercise.id) || Object.hasOwn(approvedAnkleArt, exercise.id) || Object.hasOwn(approvedNeckArt, exercise.id) ? [exercise.id] : ['knee-wall-squat', 'knee-calf-raise', 'ankle-single-leg-stand', 'ankle-single-leg-reach'].includes(exercise.id) ? [exercise.id] : exercise.id === 'catalog-side-squat' ? ['catalog-side-squat'] : Object.hasOwn(frozenPilot, exercise.id) ? frozenPilot[exercise.id] : undefined;
      if (frozen) {
        assert.equal(source, '/exercise-visuals/movements/' + frozen[0] + '.png');
        if (exercise.id === 'shoulder-neck-band-row-low') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (exercise.id === 'knee-straight-leg-raise') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (exercise.id === 'glute-bridge') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (exercise.id === 'knee-rice-care') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (exercise.id === 'shoulder-standing-arm-swings') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (exercise.id === 'shoulder-neck-serratus-wall-push') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (Object.hasOwn(approvedPullArt, exercise.id)) assert.equal(Boolean(exercise.catalogOnly), exercise.id !== 'pec-doorway-stretch', 'approved upper-body art preserves catalog/guided eligibility');
        else if (Object.hasOwn(approvedHipArt, exercise.id)) assert.equal(Boolean(exercise.catalogOnly), exercise.id !== 'hip-flexion-seated', 'approved hip art preserves catalog/guided eligibility');
        else if (exercise.id === 'neck-rotation-stretch') assert(!exercise.catalogOnly, 'approved art preserves guided exercise');
        else if (exercise.id === 'knee-hamstring-curl' || Object.hasOwn(approvedUpperArt, exercise.id) || Object.hasOwn(approvedSoleusArt, exercise.id) || Object.hasOwn(approvedAnkleArt, exercise.id) || Object.hasOwn(approvedNeckArt, exercise.id) || ['knee-wall-squat', 'knee-calf-raise', 'ankle-single-leg-stand', 'ankle-single-leg-reach'].includes(exercise.id)) assert(!exercise.catalogOnly, 'approved art preserves guided exercises');
        else assert(exercise.catalogOnly, 'pilot remains a reference/recording exercise');
        for (const [html, surface] of [[browse, 'catalog'], [detail, 'detail']]) {
          assert.equal((html.match(/<picture /g) ?? []).length, 1);
          assert(html.includes('data-frozen-art-picture="' + surface + '"'));
          if (exercise.id === 'knee-wall-squat') {
            assert(html.includes('<source type="image/webp" srcSet="' + responsiveSet(reviewedPhaseSrc) + '" sizes="'));
            if (surface === 'detail') {
              const shallow = '/exercise-visuals/detail/knee-wall-squat/shallow-alternative.webp';
              assert(html.includes('src="'+shallow+'"'));
              assert(html.includes('srcSet="'+responsiveSet(shallow)+'" sizes="'));
            }
          } else {
            assert(html.includes('<source type="image/webp" srcSet="' + frozenDisplaySrc(exercise.id) + '"'));
            assert(!html.includes('wall-squat/breathing-style-v2-640w.webp'));
          }
          assert(html.includes('<img src="' + source + '"'));
        }
      } else {
        assert(!browse.includes('data-frozen-art-picture') && !detail.includes('data-frozen-art-picture'), 'other IDs do not opt in');
      }
      const sharedApproved = Object.hasOwn(approvedSoleusArt, exercise.id) || exercise.id === 'knee-calf-raise' || Object.hasOwn(approvedAnkleArt, exercise.id) || Object.hasOwn(rollerArt, exercise.id);
      function assertSharedPresentation(markup, surface) {
        if (sharedApproved) {
          assert(markup.includes('data-frozen-art-picture="shared"'), surface + ': scoped reviewed shared opt-in');
          assert(markup.includes('<source type="image/webp" srcSet="' + frozenDisplaySrc(exercise.id) + '"'), surface + ': accepted shared asset');
          assert(markup.includes('<img src="' + source + '"'), surface + ': unchanged canonical fallback');
        } else assert(!markup.includes('data-frozen-art-picture'), surface + ': keep other non-library IDs canonical');
        assert(!markup.includes('data-circle-direction-caption'), surface + ': direction cue requires actual loaded artwork');
        assert(!markup.includes('data-heel-lift-cue'), surface + ': heel cue requires actual loaded artwork');
      }
      assertSharedPresentation(card, 'non-library card');

      assert.equal(browse.includes('data-caption-webp="catalog"'), captionedWebp !== null);
      assert.equal(detail.includes('data-caption-webp="detail"'), captionedWebp !== null);
      assert(!card.includes('data-caption-webp'), 'other card routes never opt into captioned WebP');
      if (captionedWebp || (exercise.id === 'knee-rice-care' && Object.hasOwn(captionLabels, exercise.id)) || (exercise.id === 'shoulder-neck-serratus-wall-push' && Object.hasOwn(captionLabels, exercise.id)) || (Object.hasOwn(approvedPullArt, exercise.id) && Object.hasOwn(captionLabels, exercise.id)) || (Object.hasOwn(approvedUpperArt, exercise.id) && Object.hasOwn(captionLabels, exercise.id)) || (Object.hasOwn(approvedSoleusArt, exercise.id) && Object.hasOwn(captionLabels, exercise.id)) || ((Object.hasOwn(approvedNeckArt, exercise.id) || Object.hasOwn(approvedAnkleArt, exercise.id)) && Object.hasOwn(captionLabels, exercise.id))) {
        const labels = captionLabels[exercise.id][language];
        for (const markup of [card, browse, detail]) {
          let previous = -1;
          for (const label of labels) {
            const index = markup.indexOf('>' + label + '</span>');
            assert(index > previous, 'existing localized caption order remains: ' + label);
            previous = index;
          }
        }
        assert(source.endsWith('/' + exercise.id + '.png'), 'non-library card keeps the canonical PNG');
      }

      assert(!detail.includes('放大觀看影片') && !detail.includes('Enlarge video'), 'no extra video-enlarge button on exercise details');
      assert(!detail.includes('id="exercise-video-title"'), 'exercise video dialog is not rendered');
      const inlineVideos = detail.match(/<iframe[^>]*>/g) ?? [];
      assert(inlineVideos.every(frame => /allowfullscreen/i.test(frame)), 'all inline players retain fullscreen permission');

      if (exercise.catalogOnly) {
        const notice = language === 'en'
          ? 'This exercise is for reference only; guided training is not available yet.'
          : '此動作目前僅供查詢，尚未開放引導訓練。';
        assert(!detail.includes(notice), `no detail overview banner for ${exercise.id}, ${language}`);
        assert(browse.includes(language === 'en' ? 'Reference and recording only' : '僅供查閱與記錄'), 'library label is not removed');
        assert(!detail.includes('id="start"') && !detail.includes('href="/session/'), 'catalog detail remains reference-only');
        for (const section of ['steps', 'safety', 'record']) assert(detail.includes(`id="${section}"`));
      }
      if (exercise.id === 'catalog-prone-ytw') {
        assert(!source, 'new reference does not borrow unrelated movement art');
        const figure = detail.match(/<figure\b[^>]*data-ytw-art[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? '';
        assert.deepEqual([...figure.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]), [ytwFolder + 'y.webp']);
        assert.equal((figure.match(/<button\b/g) ?? []).length, 3);
        assert.equal((figure.match(/aria-pressed="true"/g) ?? []).length, 1);
        assert.match(figure, language === 'en' ? /Left, arms rest.*right, both arms lift/ : /左圖雙臂.*右圖雙臂小幅離地/);
        for (const letter of ['Y','T','W']) {
          assert(figure.includes(language === 'en' ? `Show ${letter} illustration` : `顯示 ${letter} 示意圖`));
        }
        for (const artwork of [browse, app.renderLibrarySearchCard(exercise)]) {
          assert.deepEqual([...artwork.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]), [ytwFolder + 'y.webp']);
          assert(!artwork.includes('data-ytw-art'), 'card uses one static representative');
        }
        assert(!detail.includes('side-start.webp') && !detail.includes('side-lift.webp'), 'obsolete side comparison is not shipped');
        assert.equal(exercise.catalogOnly, true);
        assert.equal(exercise.dosageStatus, 'unspecified');
        for (const field of ['sets', 'reps', 'holdSeconds', 'restSeconds']) assert.equal(exercise[field], 0);
        assert(!card.includes('grid-cols-3'), 'unspecified dose is not rendered as numeric prescription');
        assert(!detail.includes('/session/'), 'catalog reference has no guided entry');
        const frames = [...detail.matchAll(/<iframe title="([^"]+)"/g)].map(match => match[1]);
        assert.equal(frames.length, 2, 'Y/T/W detail provides exactly two demo players');
        assert(!frames[0].includes('Dimitro Flex'), 'the supplement is not the first player');
        const supplementaryTitle = language === 'en' ? 'Supplementary reference: Dimitro Flex' : '補充參考：Dimitro Flex';
        const supplementalDose = language === 'en' ? 'Any sets or reps in this video are not app recommendations.' : '影片提到的組次不是 App 的訓練建議。';
        const originalDose = language === 'en' ? 'The original demonstration specifies no sets' : '原示範未提供組次';
        assert(frames[1].includes(supplementaryTitle), 'the second player is labeled as reference-only');
        assert.equal(exercise.alternateVideos[0].url, 'https://www.youtube.com/watch?v=B-cl8xpt4U8');
        assert(detail.includes(originalDose), 'no-dose wording refers to the original video only');
        const supplement = detail.indexOf('data-ytw-video-reference');
        assert(supplement > detail.indexOf(frames[0]), 'supplement and disclosure follow the original player');
        const disclosureIndex = detail.indexOf(supplementalDose, supplement);
        const playerIndex = detail.indexOf('<iframe title="' + frames[1] + '"', supplement);
        assert(supplement < disclosureIndex && disclosureIndex < playerIndex, 'localized disclosure precedes the supplementary player');
        assert.equal(exercise.youtubeEmbedUrl, 'https://www.youtube.com/embed/QdGTI4Lshg4');
        assert.equal((detail.match(/<iframe[^>]*allowfullscreen/gi) ?? []).length, 2, 'both Y/T/W players retain fullscreen permission');
        for (const section of ['steps','safety','adjustments']) assert(detail.includes(`id="${section}"`));
        for (const markup of [app.renderIdentity(exercise), app.renderLog(exercise)]) {
          assert(!markup.includes('<img'), 'no unrelated art in detail/records');
          assert(markup.includes('role="img"'), 'accessible identity fallback remains');
        }
        assert(card.includes(language === 'en' ? 'No prescribed dose' : '未設定訓練劑量'));
        comparisons++;
        continue;
      }
      assert(!detail.includes('data-ytw-art') && !browse.includes(ytwFolder) && !card.includes(ytwFolder), 'Y/T/W art stays within its own exercise');
      assert(!detail.includes('data-ytw-video-reference'), 'other exercises do not use the W-specific video disclaimer');
      assert(source,`library art exists: ${exercise.id}`);
      for(const compact of [false,true]) {
        const identity=app.renderIdentity(exercise,compact);
        assertSharedPresentation(identity, 'session identity');
        assert.equal(identity.match(/<img[^>]*src="([^"]+)"/)?.[1],source,`same image for ${exercise.id}, ${language}, compact=${compact}`);
        assert(!identity.includes('/hip-sit-to-stand.svg'),'legacy pose must not replace library art');
        if(exercise.id==='hip-sit-to-stand') {
          assert(identity.includes('/exercise-visuals/hip-sit-to-stand-muscles.svg'),'canonical pose retains supplemental muscle map');
          for(const label of (language==='en' ? ['Primary regions','Secondary regions','Glutes and front thighs','Trunk support and back thighs','diagonal stripes'] : ['主要訓練區域','輔助訓練區域','臀部與大腿前側','軀幹穩定與大腿後側','P 加斜線'])) assert(identity.includes(label),'supplemental muscle labels remain');
        }
        comparisons++;
      }
      const isChinDetail = exercise.id === 'shoulder-neck-chin-tuck';
      if (isChinDetail) {
        assert.equal(source, chinOriginal, 'non-library cards, session identity and records keep the canonical PNG');
        const overview = detail.match(/<section\b[^>]*id="overview"[^>]*>[\s\S]*?<\/section>/)?.[0] ?? '';
        const figure = overview.match(/<figure\b[^>]*data-chin-hero[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? '';
        assert.deepEqual([...figure.matchAll(/<img[^>]*src="([^"]+)"/g)].map(match => match[1]), [chinStart], 'initial phase replaces the detail hero without preloading later phase');
        const phaseLabels = language === 'en' ? ['Starting position', 'Gently draw chin back'] : ['起始姿勢', '下巴輕收向後'];
        const startAlt = language === 'en' ? 'Side view: seated on a chair, before the chin moves back.' : '側面圖：坐在椅子上，尚未開始收下巴。';
        assert(figure.includes(`alt="${startAlt}"`), 'initial illustration describes the starting scene without claiming relaxation');
        assert(!figure.includes('data-chin-direction'), 'direction cues are absent before the finish frame is loaded');
        assert.equal((figure.match(/<button\b/g) ?? []).length, 2, 'two phase controls appear in the hero');
        for (const label of phaseLabels) assert(figure.includes(`>${label}</button>`));
        assert(!overview.includes(chinOriginal), 'the detail hero does not request the canonical PNG');
        assert(!detail.includes(language === 'en' ? 'Step-by-step illustrations' : '分步圖解'), 'no redundant disclosure');
      } else {
        const expectedDetail = exercise.id === 'hip-sit-to-stand'
          ? '/exercise-visuals/detail/hip-sit-to-stand/sit.webp'
          : losslessBridge ?? captionedWebp ?? source;
        assert.equal(detail.match(/<img[^>]*src="([^"]+)"/)?.[1],expectedDetail,`detail image for ${exercise.id}, ${language}`);
      }
      if (exercise.id === 'hip-sit-to-stand') {
        assert.equal(source, '/exercise-visuals/movements/hip-sit-to-stand.png', 'non-library cards and records keep the canonical image');
        assert(!detail.includes('/exercise-visuals/detail/hip-sit-to-stand/stand.webp'), 'later phase is not preloaded');
      }
      const detailTitle=card.match(/<h3[^>]*>(.*?)<\/h3>/)?.[1];
      assert(detailTitle && detail.includes(`>${detailTitle}</h1>`),`detail localized title for ${exercise.id}, ${language}`);
      for(const section of ['steps','safety']) assert(detail.includes(`id="${section}"`),`detail ${section} remains for ${exercise.id}`);
      const expectAdjustments = exercise.id !== 'neck-heat-relax' || language !== 'en';
      assert.equal(detail.includes('id="adjustments"'), expectAdjustments, `scoped adjustment visibility for ${exercise.id}, ${language}`);
      if (Object.hasOwn(rollerArt, exercise.id)) {
        const seconds = 389;
        const link = 'https://www.youtube.com/watch?v=HilapPJDS2A&amp;t=' + seconds + 's';
        assert.equal(detail.split(link).length - 1, 1, 'exact timestamped source appears exactly once');
        assert(!detail.includes('<iframe') && !detail.includes('youtube.com/results?'), 'link-only reference is not a primary demo or search fallback');
        assert(detail.includes('target="_blank" rel="noopener noreferrer"'));
      } else {
        assert(detail.includes('<iframe') || /href="https:\/\/www\.youtube\.com\/results\?/.test(detail),'adjacent original video or search fallback remains');
      }
      assert.equal(detail.includes(`href="/session/${exercise.id}"`),!exercise.catalogOnly,`guided start eligibility for ${exercise.id}`);
      assert(detail.includes('href="/exercises?mode=all"'),'library filter query preserved');
      comparisons++;
      const record=app.renderLog(exercise);
      assertSharedPresentation(record, 'saved log');
      assert.equal(record.match(/<img[^>]*src="([^"]+)"/)?.[1],source,`saved log image for ${exercise.id}, ${language}`);
      const title=card.match(/<h3[^>]*>(.*?)<\/h3>/)?.[1];
      assert(title && record.includes(title),`saved log localized identity for ${exercise.id}, ${language}`);
      if(exercise.id==='hip-sit-to-stand') assert(record.includes('/exercise-visuals/hip-sit-to-stand-muscles.svg'),'saved log preserves supplemental muscle map');
      assert(!record.includes('Stored title'),'known ID resolves current localized identity');
      comparisons++;
    }
    const missing=app.renderMissing();
    assert(!missing.includes('<img'),'missing catalog record does not borrow another exercise image');
    assert(missing.includes('role="img"'),'missing image retains accessible fallback');
  }
  console.log(`Identity art regression passed: ${comparisons} actual library/detail/session/record source comparisons, bilingual and missing-ID fallback.`);
} finally { rmSync(temporary,{recursive:true,force:true}); }
