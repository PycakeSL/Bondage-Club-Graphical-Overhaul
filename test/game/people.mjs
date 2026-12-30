/** Invented people in ordinary clothes. */
export const LOOKS = [
  {
    skin: 'White',
    hair: '#5A3A28',
    parts: {
      Cloth: ['CocktailDress', '#8A3B4A'],
      Shoes: ['Heels1', '#3A2A2A'],
      HairFront: ['HairFront1'],
      HairBack: ['HairBack3'],
    },
  },
  {
    skin: 'Asian',
    hair: '#1E1A1A',
    parts: {
      Cloth: ['TShirt1', '#D8D8D0'],
      ClothLower: ['Jeans1', '#4A5F86'],
      Shoes: ['Sneakers1'],
      HairFront: ['HairFront4'],
      HairBack: ['HairBack6'],
    },
  },
  {
    skin: 'White',
    hair: '#C9A45A',
    parts: {
      Cloth: ['Sweater1', '#4F7A5C'],
      ClothLower: ['ShortPencilSkirt', '#3C3C48'],
      Shoes: ['Boots1', '#4A3528'],
      HairFront: ['HairFront6'],
      HairBack: ['HairBack11'],
    },
  },
  {
    skin: 'Black',
    hair: '#2A1F1C',
    parts: {
      Cloth: ['SummerDress', '#D0B060'],
      Shoes: ['Heels1', '#8A6A30'],
      HairFront: ['HairFront3'],
      HairBack: ['HairBack13'],
    },
  },
  {
    skin: 'White',
    hair: '#8A2F22',
    parts: {
      Cloth: ['Blouse1', '#E8E4DC'],
      ClothLower: ['Jeans1', '#2E2E38'],
      Shoes: ['Boots1', '#222222'],
      HairFront: ['HairFront8'],
      HairBack: ['HairBack1'],
    },
  },
];

/** People in leather, latex and metal, to judge the shine. */
export const SHINY = [
  {
    skin: 'White',
    hair: '#5A3A28',
    parts: {
      Cloth: ['TShirt1', '#B0B0B8'],
      ClothLower: ['LatexPants1', '#1C1C22'],
      Gloves: ['LatexElbowGloves', '#1C1C22'],
      Shoes: ['LatexAnkleShoes', '#1C1C22'],
      HairFront: ['HairFront1'],
      HairBack: ['HairBack3'],
    },
  },
  {
    skin: 'Asian',
    hair: '#1E1A1A',
    parts: {
      Cloth: ['MaidLatex'],
      Shoes: ['TallerBoots', '#2A2020'],
      ItemNeck: ['ShinySteelCollar'],
      HairFront: ['HairFront4'],
      HairBack: ['HairBack6'],
    },
  },
  {
    skin: 'White',
    hair: '#C9A45A',
    parts: {
      Cloth: ['Sweater1', '#8A3040'],
      ClothLower: ['LongLeatherSkirt', '#3A2A22'],
      Shoes: ['WesternBoots', '#5A3A24'],
      ClothAccessory: ['LargeBelt'],
      HairFront: ['HairFront6'],
      HairBack: ['HairBack11'],
    },
  },
];

/** The clothes of a look, the way the game's server lists them. */
export function appearance(look) {
  const item = (Group, Name, Color = 'Default') => ({ Group, Name, Color });
  return [
    item('BodyUpper', 'Normal', look.skin),
    item('BodyLower', 'Normal', look.skin),
    item('Head', 'Default', look.skin),
    item('ArmsLeft', 'Default', look.skin),
    item('ArmsRight', 'Default', look.skin),
    item('HandsLeft', 'Default', look.skin),
    item('HandsRight', 'Default', look.skin),
    item('Eyes', 'Eyes1', '#5A7A9A'),
    item('Eyes2', 'Eyes1', '#5A7A9A'),
    item('Eyebrows', 'Eyebrows1', look.hair),
    item('Mouth', 'Regular'),
    item('Bra', 'Bra1', '#EEEEEE'),
    item('Panties', 'Panties1', '#EEEEEE'),
    ...Object.entries(look.parts).map(([group, [name, color]]) =>
      item(group, name, group.startsWith('Hair') ? look.hair : color),
    ),
  ];
}

/** Somebody as the game's server describes them. */
export const person = (index, extra = {}, looks = LOOKS) => ({
  ID: `test${index}`,
  MemberNumber: 100 + index,
  Name: ['Ada', 'Bea', 'Cleo', 'Dina', 'Eva'][index % 5],
  Nickname: '',
  AssetFamily: 'Female3DCG',
  Appearance: appearance(looks[index % looks.length]),
  ActivePose: null,
  Title: 'None',
  Creation: 1,
  Reputation: [],
  ItemPermission: 2,
  Difficulty: { Level: 1, LastChange: 1 },
  ArousalSettings: {},
  OnlineSharedSettings: {},
  Inventory: [],
  WhiteList: [],
  BlackList: [],
  Lovership: [],
  LabelColor: '#ffffff',
  Description: '',
  Game: {},
  MapData: undefined,
  ...extra,
});
