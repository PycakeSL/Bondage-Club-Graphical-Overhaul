// Up to version 0.4.1 this plugin had another name, and a script manager may keep that version
// next to this one. Two at once would light everything twice, so the old one is switched off
// for as long as this one runs. What it saved stays as it was.
export function silenceOldCopy(mod) {
  let isSilent = false;
  mod.hookFunction('DrawProcess', 2, (args, next) => {
    const old = globalThis.BCGPlus?.settings;
    if (old && !isSilent) {
      isSilent = true;
      for (const name in old) if (typeof old[name] === 'boolean') old[name] = false;
      old.volume = 0;
      console.info(
        'BCGO: "Bondage Club Graphics+" is the old name of this plugin. Please delete it.',
      );
    }
    return next(args);
  });
}
