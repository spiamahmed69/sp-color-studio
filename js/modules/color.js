/* SP Color Studio — pure colour maths (no DOM). Works in the browser (window.ColorMath) and in Node (globalThis.ColorMath). */
(function (root) {
  'use strict';

  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function round(n) { return Math.round(n); }

  function normalizeHex(hex) {
    if (typeof hex !== 'string') return null;
    var h = hex.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(h)) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return '#' + h.toUpperCase();
  }

  function hexToRgb(hex) {
    var h = normalizeHex(hex);
    if (!h) return null;
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }

  function rgbToHex(r, g, b) {
    r = clamp(round(r), 0, 255); g = clamp(round(g), 0, 255); b = clamp(round(b), 0, 255);
    function pad(n) { return ('0' + n.toString(16)).slice(-2).toUpperCase(); }
    return '#' + pad(r) + pad(g) + pad(b);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: round(h), s: round(s * 100), l: round(l * 100) };
  }

  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;
    var r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      var hk = h / 360;
      var tc = [hk + 1 / 3, hk, hk - 1 / 3];
      var out = tc.map(function (t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      });
      r = out[0]; g = out[1]; b = out[2];
    }
    return { r: round(r * 255), g: round(g * 255), b: round(b * 255) };
  }

  function hexToHsl(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) return null;
    return rgbToHsl(rgb.r, rgb.g, rgb.b);
  }

  function hslToHex(h, s, l) {
    var rgb = hslToRgb(h, s, l);
    return rgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function rgbString(rgb) {
    return 'rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')';
  }

  function hslString(hsl) {
    return 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)';
  }

  function parseRgbString(str) {
    var m = /^\s*rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)\s*$/.exec(str || '');
    if (!m) return null;
    var r = +m[1], g = +m[2], b = +m[3];
    if (r > 255 || g > 255 || b > 255) return null;
    return { r: r, g: g, b: b };
  }

  function parseHslString(str) {
    var m = /^\s*hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)\s*$/.exec(str || '');
    if (!m) return null;
    var h = +m[1], s = +m[2], l = +m[3];
    if (h > 360 || s > 100 || l > 100) return null;
    return { h: h, s: s, l: l };
  }

  /* WCAG relative luminance */
  function channelLum(c) {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function luminance(r, g, b) {
    return 0.2126 * channelLum(r) + 0.7152 * channelLum(g) + 0.0722 * channelLum(b);
  }

  function contrastRatio(fgHex, bgHex) {
    var fg = hexToRgb(fgHex), bg = hexToRgb(bgHex);
    if (!fg || !bg) return null;
    var l1 = luminance(fg.r, fg.g, fg.b);
    var l2 = luminance(bg.r, bg.g, bg.b);
    var lighter = Math.max(l1, l2), darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function contrastVerdicts(ratio) {
    if (ratio === null) return null;
    return {
      ratio: ratio,
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3,
      aaaNormal: ratio >= 7,
      aaaLarge: ratio >= 4.5
    };
  }

  /* Palette generation — real HSL hue arithmetic. Always returns 5 colours. */
  function palette(baseHex, scheme) {
    var hsl = hexToHsl(baseHex);
    if (!hsl) return null;
    var h = hsl.h, s = hsl.s, l = hsl.l;
    function at(hue, sat, lig) {
      return hslToHex(((hue % 360) + 360) % 360, clamp(sat, 0, 100), clamp(lig, 4, 96));
    }
    switch (scheme) {
      case 'monochromatic':
        return [at(h, s, l - 24), at(h, s, l - 12), at(h, s, l), at(h, s, l + 14), at(h, s, l + 28)];
      case 'analogous':
        return [at(h - 60, s, l), at(h - 30, s, l), at(h, s, l), at(h + 30, s, l), at(h + 60, s, l)];
      case 'complementary':
        return [at(h, s, l - 14), at(h, s, l), at(h, s, l + 16), at(h + 180, s, l), at(h + 180, s, l + 16)];
      case 'triadic':
        return [at(h, s, l - 10), at(h, s, l), at(h + 120, s, l), at(h + 120, s, l + 14), at(h + 240, s, l)];
      case 'split-complementary':
        return [at(h, s, l - 12), at(h, s, l), at(h + 150, s, l), at(h + 210, s, l), at(h + 210, s, l + 16)];
      default:
        return null;
    }
  }

  function gradientCss(colors, angle) {
    var valid = colors.map(normalizeHex).filter(Boolean);
    if (valid.length < 2) return null;
    return 'linear-gradient(' + clamp(angle, 0, 360) + 'deg, ' + valid.join(', ') + ')';
  }

  /* Colour blindness simulation — Machado et al. matrices (2009). Approximations. */
  var SIM_MATRICES = {
    protanopia: [
      [0.567, 0.433, 0],
      [0.558, 0.442, 0],
      [0, 0.242, 0.758]
    ],
    deuteranopia: [
      [0.625, 0.375, 0],
      [0.7, 0.3, 0],
      [0, 0.3, 0.7]
    ],
    tritanopia: [
      [0.95, 0.05, 0],
      [0, 0.433, 0.567],
      [0, 0.475, 0.525]
    ]
  };

  function simulate(rgb, type) {
    var m = SIM_MATRICES[type];
    if (!m) return null;
    function apply(row) {
      return clamp(round(row[0] * rgb.r + row[1] * rgb.g + row[2] * rgb.b), 0, 255);
    }
    return { r: apply(m[0]), g: apply(m[1]), b: apply(m[2]) };
  }

  function simulateHex(hex, type) {
    var rgb = hexToRgb(hex);
    if (!rgb) return null;
    var sim = simulate(rgb, type);
    if (!sim) return null;
    return rgbToHex(sim.r, sim.g, sim.b);
  }

  root.ColorMath = {
    clamp: clamp,
    normalizeHex: normalizeHex,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    hexToHsl: hexToHsl,
    hslToHex: hslToHex,
    rgbString: rgbString,
    hslString: hslString,
    parseRgbString: parseRgbString,
    parseHslString: parseHslString,
    luminance: luminance,
    contrastRatio: contrastRatio,
    contrastVerdicts: contrastVerdicts,
    palette: palette,
    gradientCss: gradientCss,
    simulate: simulate,
    simulateHex: simulateHex,
    SIM_TYPES: ['protanopia', 'deuteranopia', 'tritanopia']
  };
})(typeof window !== 'undefined' ? window : globalThis);
