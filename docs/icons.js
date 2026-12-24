'use strict';
// The build, public pages and editor share the same IDs. Keep saved front matter intact.
const harborIcons = (() => {
  const heroes = {
    captain: '普朗克',
    'twisted-fate': '崔斯特',
    'miss-fortune': '厄运小姐',
    graves: '格雷福斯',
    pyke: '派克',
    nautilus: '诺提勒斯',
    illaoi: '俄洛伊',
    fizz: '菲兹',
    'tahm-kench': '塔姆',
  };
  const items = {
    cutlass: '比尔吉沃特弯刀',
    cards: '命运纸牌',
    keg: '火药桶',
    anchor: '深海巨锚',
    compass: '航海罗盘',
    pistol: '燧发枪',
    lantern: '幽光提灯',
    ship: '红帆船',
  };
  const aliases = {
    planet: 'compass',
    bolt: 'cutlass',
    flame: 'keg',
    flower: 'cards',
    eye: 'lantern',
    phones: 'anchor',
  };
  const names = { ...heroes, ...items };
  function resolve(id) {
    if (typeof id !== 'string') return '';
    if (Object.hasOwn(names, id)) return id;
    return Object.hasOwn(aliases, id) ? aliases[id] : '';
  }
  function path(id) {
    const key = resolve(id);
    if (!key) return '';
    return key === 'captain' ? 'media/captain.png' : 'media/icons/' + key + '.png';
  }
  return { names, heroes, items, resolve, path };
})();
if (typeof module !== 'undefined') module.exports = harborIcons;
