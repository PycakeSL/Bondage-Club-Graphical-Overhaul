/**
 * Runs inside the game's page: how well every text can be told from what lies behind it. Gives
 * the texts for which that is hard. A contrast of 3 is what the usual rules for web pages ask
 * for large letters.
 */
export function addLegible() {
  const light = ([r, g, b]) => {
    const part = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * part(r) + 0.7152 * part(g) + 0.0722 * part(b);
  };
  const contrast = (a, b) => {
    const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (color) => {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = '#000';
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = ([r, g, b, a], under) => [r, g, b].map((v, i) => v * a + under[i] * (1 - a));
  const mean = (x, y, w, h) => {
    x = Math.max(0, Math.min(1998, Math.round(x)));
    y = Math.max(0, Math.min(998, Math.round(y)));
    w = Math.max(2, Math.min(2000 - x, Math.round(w)));
    h = Math.max(2, Math.min(1000 - y, Math.round(h)));
    const { data } = MainCanvas.getImageData(x, y, w, h);
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += data[i + k];
    return sum.map((v) => v / (data.length / 4));
  };

  /** The texts that the game draws itself. */
  function drawnTexts() {
    const found = [];
    const { fillText } = MainCanvas;
    MainCanvas.fillText = function (text, x, y, limit) {
      const color = rgba(this.fillStyle);
      const width = Math.min(limit ?? Infinity, this.measureText(text).width);
      const left = { center: x - width / 2, right: x - width }[this.textAlign] ?? x;
      if (text.trim() && this.globalAlpha > 0.5) {
        const behind = mean(left, y - 10, width, 20);
        found.push({ text, x: left, y, contrast: contrast(over(color, behind), behind) });
      }
      return fillText.call(this, text, x, y, limit);
    };
    DrawProcess(CurrentTime);
    delete MainCanvas.fillText;
    // Letters with an edge are drawn twice: the edge first, then the letters on top.
    return found.filter(
      (one, i) =>
        !found.slice(i + 1).some((next) => next.text === one.text && Math.abs(next.x - one.x) < 4),
    );
  }

  /** The texts of the page that lies over the game's picture. */
  function writtenTexts() {
    const found = [];
    const scale = 2000 / innerWidth;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent.trim();
      const element = node.parentElement;
      if (!text || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        continue;
      if (['SCRIPT', 'STYLE', 'OPTION', 'TEXTAREA'].includes(element.tagName)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (!box.width || x < 0 || y < 0 || x > innerWidth || y > innerWidth / 2) continue;
      if (!document.elementsFromPoint(x, y).some((on) => on === element || on.contains(element)))
        continue;
      const layers = [];
      for (let on = element; on; on = on.parentElement) {
        const { backgroundColor, backgroundImage, opacity } = getComputedStyle(on);
        for (const [color] of backgroundImage.matchAll(/rgba?\([^)]*\)|color\([^)]*\)/g)) {
          layers.push([...rgba(color).slice(0, 3), rgba(color)[3] * opacity]);
          break;
        }
        layers.push([...rgba(backgroundColor).slice(0, 3), rgba(backgroundColor)[3] * opacity]);
      }
      const canvas = mean(
        (box.x + box.width / 4) * scale,
        box.y * scale,
        (box.width / 2) * scale,
        box.height * scale,
      );
      const behind = layers.reduceRight((under, layer) => over(layer, under), canvas);
      const color = rgba(getComputedStyle(element).color);
      // Some letters are there for people who cannot see, with an icon in their place.
      const hasIcon = [null, '::before', '::after'].some((part) => {
        const { backgroundImage, maskImage, content } = getComputedStyle(element, part);
        return [backgroundImage, maskImage, content].join().includes('url(');
      });
      if (color[3] === 0 && hasIcon) continue;
      found.push({
        text,
        x: box.x * scale,
        y: y * scale,
        contrast: contrast(over(color, behind), behind),
        off: !!element.closest('[disabled], [aria-disabled=true]'),
      });
    }
    return found;
  }

  window.readTexts = () => [...drawnTexts(), ...writtenTexts()];

  /** Words of the page whose letters are cut off at the bottom, such as the tail of a "g". */
  window.findCut = () => {
    const cut = [];
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const own = node.parentElement;
      if (!/[gjpqy]/.test(node.data) || !own.checkVisibility({ visibilityProperty: true }))
        continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const line = [...range.getClientRects()].at(-1);
      const size = parseFloat(getComputedStyle(own).fontSize);
      if (!line?.width || !size) continue;
      let box = own;
      while (box && getComputedStyle(box).overflowY === 'visible') box = box.parentElement;
      // What scrolls, or has more lines than fit, may end anywhere.
      if (!box || box.scrollHeight - box.clientHeight > size) continue;
      // Below the letters, a line has some room of its own, which may be lost.
      const { fontStyle, fontWeight, fontFamily } = getComputedStyle(own);
      probe.font = `${fontStyle} ${fontWeight} ${size}px ${fontFamily}`;
      const { fontBoundingBoxDescent, actualBoundingBoxDescent } = probe.measureText(node.data);
      const lost = line.bottom - box.getBoundingClientRect().bottom;
      const tail = lost - (fontBoundingBoxDescent - actualBoundingBoxDescent);
      if (tail > 1 && lost < size * 0.6)
        cut.push(
          `${node.data.trim().slice(0, 30)} (${box.id || box.className}: ${tail.toFixed(1)})`,
        );
    }
    return cut;
  };

  /** What can be clicked, but lies under something else, outside the window, or is cut off. */
  window.findHidden = () => {
    const open = document.querySelector('dialog:modal') ?? document.body;
    const all = [...open.querySelectorAll('button, input, select, textarea')];
    return all
      .filter((one) => one.checkVisibility({ visibilityProperty: true }))
      .map((one) => {
        // The rooms are one long list, which can be scrolled.
        if (one.closest('#chat-search-room-grid')) one.scrollIntoView({ block: 'nearest' });
        const { x, y, width, height } = one.getBoundingClientRect();
        const on = document.elementFromPoint(x + width / 2, y + height / 2);
        if (width >= 12 && height >= 12 && on && (one.contains(on) || on.contains(one)))
          return null;
        return `${one.id || one.className} ${[x, y, width, height].map(Math.round)} under ${on?.id || on?.className}`;
      })
      .filter(Boolean);
  };

  /** Rows of square buttons, which are smaller in the new look and closer together. */
  const BARS =
    '.screen-header, .screen-hgroup, .dialog-menubar, .dialog-paginate, #dialog-expression, #dialog-pose';

  /** Where everything is that can be clicked or typed into, by its name on the page. */
  window.readPlaces = () => {
    const buttons = [];
    const { DrawButton, DrawBackNextButton } = window;
    const note = (x, y, w, h) => buttons.push([x, y, w, h].map(Math.round).join(' '));
    window.DrawButton = (...args) => (note(...args), DrawButton(...args));
    window.DrawBackNextButton = (...args) => (note(...args), DrawBackNextButton(...args));
    DrawProcess(CurrentTime);
    Object.assign(window, { DrawButton, DrawBackNextButton });
    const page = [];
    for (const element of document.querySelectorAll('button, input, select, textarea, a')) {
      if (!element.checkVisibility({ visibilityProperty: true })) continue;
      const { x, y, width, height } = element.getBoundingClientRect();
      if (width)
        page.push({
          id: element.id,
          isMenu: !!element.closest('#chat-search-search-menu, #chat-search-room-open-search-menu'),
          isOurs: !!element.closest('#bcgo-picker, .bcgo-word'),
          isBar: !!element.closest(BARS),
          box: [x, y, width, height].map((n) => (n * 2000) / innerWidth),
        });
    }
    return { buttons, page };
  };
}
