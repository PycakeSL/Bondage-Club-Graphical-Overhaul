/**
 * A crate as addons make them: a back behind the person, a mask that cuts off whatever sticks
 * out of the opening, and a shell and a door in front of them. The pictures are plain colours.
 * The second one has a half see-through door.
 */
export async function addCrates(page) {
  const pictures = await page.evaluate(() => {
    const draw = (paint) => {
      const ctx = Object.assign(document.createElement('canvas'), {
        width: 500,
        height: 500,
      }).getContext('2d');
      paint(ctx);
      return ctx.canvas.toDataURL().split(',')[1];
    };
    const box = (colour, ...area) => {
      return (ctx) => {
        ctx.fillStyle = colour;
        ctx.fillRect(...area);
      };
    };
    const bars = (ctx) => {
      for (let x = 120; x < 390; x += 45) box('#C0C0C8', x, 86, 8, 286)(ctx);
    };
    const layers = [
      { Name: 'Back', Priority: 4 },
      {
        Name: 'Mask',
        HasImage: false,
        Priority: 59,
        Alpha: [
          {
            Masks: [
              [0, -200, 109, 1200],
              [391, -200, 109, 1200],
              [0, 368, 500, 900],
            ],
            Pose: ['AllFours', 'Hogtied'],
          },
        ],
      },
      { Name: 'Shell', Priority: 59 },
      { Name: 'Door', Priority: 60 },
    ];
    for (const Name of ['TestCrate', 'GlassCrate'])
      AssetAdd(
        AssetGroupGet('Female3DCG', 'ItemDevices'),
        {
          Name,
          Random: false,
          Left: 0,
          Top: 0,
          SetPose: ['AllFours'],
          AllowActivePose: ['Hogtied', 'AllFours'],
          OverrideHeight: { Height: -550, Priority: 58 },
          Priority: 58,
          Effect: ['Freeze'],
          Layer: layers,
        },
        {},
        AssetFemale3DCG.find(({ Group }) => Group === 'ItemDevices'),
      );
    return {
      Back: draw(box('#303848', 60, 60, 380, 340)),
      Shell: draw((ctx) => {
        box('#A06040', 50, 50, 400, 360)(ctx);
        ctx.clearRect(105, 86, 290, 286);
      }),
      Door: draw(bars),
      Glass: draw((ctx) => {
        bars(ctx);
        box('rgba(192,192,200,0.5)', 105, 86, 290, 286)(ctx);
      }),
    };
  });
  await page.route(/(Test|Glass)Crate_(\w+)\.png/, (route) => {
    const [, crate, layer] = /(Test|Glass)Crate_(\w+)\.png/.exec(route.request().url());
    const picture = pictures[crate === 'Glass' && layer === 'Door' ? 'Glass' : layer];
    return route.fulfill({ contentType: 'image/png', body: Buffer.from(picture, 'base64') });
  });
}
