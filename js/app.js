/* SP Color Studio — app logic. Colour maths lives in js/modules/color.js (window.ColorMath). */
(function () {
  'use strict';
  var CM = window.ColorMath;
  var STORAGE_KEY = 'spColorStudio.savedPalettes.v1';

  function $(id) { return document.getElementById(id); }
  function showNotice(msg, isError) {
    var n = $('notice');
    if (!n) return;
    n.textContent = msg;
    n.hidden = false;
    n.style.background = isError ? '#FDECEC' : '#E6F4EA';
    n.style.borderColor = isError ? '#E63946' : '#2E7D32';
    n.style.color = isError ? '#7A1010' : '#14532D';
    window.clearTimeout(showNotice._t);
    showNotice._t = window.setTimeout(function () { n.hidden = true; }, 4000);
  }

  function copyText(text, label) {
    function done() { showNotice((label || 'Value') + ' copied: ' + text); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text); done();
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  /* ---------- shared state ---------- */
  var state = { hex: '#E63946', scheme: 'analogous', palette: [] };

  function bestTextOn(hex) {
    var rgb = CM.hexToRgb(hex);
    if (!rgb) return '#14213D';
    return CM.luminance(rgb.r, rgb.g, rgb.b) > 0.5 ? '#14213D' : '#FFFFFF';
  }

  /* ---------- colour picker ---------- */
  function setBase(hex, source) {
    var norm = CM.normalizeHex(hex);
    if (!norm) { showNotice('That is not a valid HEX colour. Use 3 or 6 hex digits, e.g. #E63946.', true); return false; }
    state.hex = norm;
    var rgb = CM.hexToRgb(norm);
    var hsl = CM.rgbToHsl(rgb.r, rgb.g, rgb.b);
    if (source !== 'native') $('pickerColor').value = norm;
    if (source !== 'hex') $('hexInput').value = norm;
    if (source !== 'rgb') $('rgbInput').value = CM.rgbString(rgb);
    if (source !== 'hsl') $('hslInput').value = CM.hslString(hsl);
    var sw = $('bigSwatch');
    sw.style.background = norm;
    sw.style.color = bestTextOn(norm);
    $('swatchHexLabel').textContent = norm;
    $('swatchRgbLabel').textContent = CM.rgbString(rgb);
    generatePalette();
    updateSimulator();
    return true;
  }

  /* ---------- palette generator ---------- */
  function generatePalette() {
    var pal = CM.palette(state.hex, state.scheme);
    if (!pal) return;
    state.palette = pal;
    var grid = $('paletteGrid');
    grid.innerHTML = '';
    pal.forEach(function (hex, i) {
      var hsl = CM.hexToHsl(hex);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.setAttribute('aria-label', 'Copy colour ' + hex);
      b.innerHTML = '<span class="chip" style="background:' + hex + '"></span>' +
        '<span class="hex">' + hex + '<small>hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)</small></span>';
      b.addEventListener('click', function () { copyText(hex, 'HEX'); });
      grid.appendChild(b);
    });
    $('paletteSchemeLabel').textContent = state.scheme.charAt(0).toUpperCase() + state.scheme.slice(1);
    $('paletteBaseLabel').textContent = state.hex;
  }

  /* ---------- gradient builder ---------- */
  function updateGradient() {
    var colors = [$('gradColor1').value, $('gradColor2').value];
    if ($('gradColor3Enabled').checked) colors.push($('gradColor3').value);
    var angle = parseInt($('gradAngle').value, 10) || 0;
    $('gradAngleLabel').textContent = angle + '°';
    var css = CM.gradientCss(colors, angle);
    if (!css) { $('gradientCode').textContent = 'Pick at least two valid colours.'; return; }
    $('gradientPreview').style.background = css;
    $('gradientCode').textContent = 'background: ' + css + ';';
    $('gradientPreview').dataset.css = css;
  }

  /* ---------- contrast checker ---------- */
  function updateContrast() {
    var fg = CM.normalizeHex($('fgHex').value);
    var bg = CM.normalizeHex($('bgHex').value);
    if (!fg || !bg) {
      $('contrastRatio').textContent = '—';
      $('contrastSummary').textContent = 'Enter two valid HEX colours to check the contrast.';
      return;
    }
    if (fg !== $('fgHex').value) $('fgHex').value = fg;
    if (bg !== $('bgHex').value) $('bgHex').value = bg;
    $('fgColor').value = fg;
    $('bgColor').value = bg;
    var ratio = CM.contrastRatio(fg, bg);
    var v = CM.contrastVerdicts(ratio);
    $('contrastRatio').textContent = ratio.toFixed(2) + ' : 1';
    $('contrastSummary').textContent = 'Foreground ' + fg + ' on background ' + bg + '.';
    var rows = [
      ['AA — normal text (4.5 : 1)', v.aaNormal],
      ['AA — large text (3 : 1)', v.aaLarge],
      ['AAA — normal text (7 : 1)', v.aaaNormal],
      ['AAA — large text (4.5 : 1)', v.aaaLarge]
    ];
    var tbody = $('verdictBody');
    tbody.innerHTML = '';
    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      var td1 = document.createElement('td'); td1.textContent = row[0];
      var td2 = document.createElement('td');
      var badge = document.createElement('span');
      badge.className = 'badge ' + (row[1] ? 'pass' : 'fail');
      badge.textContent = row[1] ? 'Pass' : 'Fail';
      td2.appendChild(badge);
      tr.appendChild(td1); tr.appendChild(td2);
      tbody.appendChild(tr);
    });
    var pv = $('contrastPreview');
    pv.style.background = bg;
    pv.style.color = fg;
    pv.querySelector('.pv-normal').style.color = fg;
    pv.querySelector('.pv-large').style.color = fg;
  }

  /* ---------- colour blindness simulator ---------- */
  function updateSimulator() {
    var grid = $('simGrid');
    grid.innerHTML = '';
    var base = state.hex;
    var pal = state.palette.length ? state.palette : [base];
    CM.SIM_TYPES.forEach(function (type) {
      var simHex = CM.simulateHex(base, type);
      var card = document.createElement('div');
      card.className = 'sim-card';
      var rows = pal.map(function (hex) {
        var s = CM.simulateHex(hex, type);
        return '<span style="flex:1;height:34px;background:' + s + '" title="' + hex + ' simulated as ' + s + '"></span>';
      }).join('');
      var label = type === 'protanopia' ? 'Protanopia (red-blind)' :
        type === 'deuteranopia' ? 'Deuteranopia (green-blind)' : 'Tritanopia (blue-blind)';
      card.innerHTML =
        '<div class="sim-chip" style="background:' + simHex + '"></div>' +
        '<div class="sim-body"><b>' + label + '</b>' +
        '<span class="mono">' + base + ' looks like ' + simHex + '</span>' +
        '<div style="display:flex;border-radius:6px;overflow:hidden;margin-top:8px">' + rows + '</div>' +
        '<span class="mono" style="font-size:.78rem">Your palette, simulated</span></div>';
      grid.appendChild(card);
    });
  }

  /* ---------- saved palettes ---------- */
  function loadSaved() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (e) { return []; }
  }
  function storeSaved(list) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function renderSaved() {
    var list = loadSaved();
    var ul = $('savedList');
    ul.innerHTML = '';
    $('savedCount').textContent = list.length + (list.length === 1 ? ' palette' : ' palettes') + ' saved';
    if (!list.length) {
      var li = document.createElement('li');
      li.textContent = 'No saved palettes yet. Generate a palette above and save it here.';
      li.style.color = 'var(--muted)';
      ul.appendChild(li);
      return;
    }
    list.forEach(function (item, idx) {
      var li = document.createElement('li');
      li.className = 'saved-item';
      var chips = item.colors.map(function (c) {
        return '<span style="background:' + c + '" title="' + c + '"></span>';
      }).join('');
      li.innerHTML = '<div class="mini-row">' + chips + '</div>' +
        '<div><span class="saved-name"></span><br><span class="saved-meta">' + item.scheme + ' · base ' + item.base + ' · ' + item.colors.join(', ') + '</span></div>';
      li.querySelector('.saved-name').textContent = item.name;
      var actions = document.createElement('div');
      actions.className = 'actions';
      var loadBtn = document.createElement('button');
      loadBtn.type = 'button'; loadBtn.className = 'btn ghost small'; loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', function () {
        setBase(item.base, null);
        state.scheme = item.scheme;
        document.querySelectorAll('input[name="scheme"]').forEach(function (r) { r.checked = r.value === item.scheme; });
        generatePalette();
        window.scrollTo({ top: $('paletteSection').offsetTop - 80, behavior: 'smooth' });
        showNotice('Loaded palette "' + item.name + '".');
      });
      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'btn ghost small'; delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        if (!window.confirm('Delete palette "' + item.name + '"?')) return;
        var cur = loadSaved();
        cur.splice(idx, 1);
        storeSaved(cur);
        renderSaved();
        showNotice('Palette deleted.');
      });
      actions.appendChild(loadBtn);
      actions.appendChild(delBtn);
      li.appendChild(actions);
      ul.appendChild(li);
    });
  }

  function exportSaved() {
    var list = loadSaved();
    var blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sp-color-studio-palettes.json';
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    showNotice('Exported ' + list.length + ' saved palette(s) as JSON.');
  }

  function importSaved(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error('not an array');
        var clean = [];
        data.forEach(function (item) {
          if (!item || typeof item.name !== 'string' || !Array.isArray(item.colors)) return;
          var colors = item.colors.map(CM.normalizeHex).filter(Boolean);
          if (colors.length !== 5) return;
          clean.push({ name: item.name.slice(0, 60), base: CM.normalizeHex(item.base) || colors[0], scheme: item.scheme || 'custom', colors: colors });
        });
        if (!clean.length) { showNotice('No valid palettes found in that file.', true); return; }
        var merged = loadSaved().concat(clean);
        storeSaved(merged);
        renderSaved();
        showNotice('Imported ' + clean.length + ' palette(s).');
      } catch (e) {
        showNotice('That file is not a valid SP Color Studio palette export.', true);
      }
    };
    reader.onerror = function () { showNotice('Could not read that file.', true); };
    reader.readAsText(file);
  }

  /* ---------- wire up ---------- */
  function init() {
    $('pickerColor').addEventListener('input', function () { setBase(this.value, 'native'); });
    $('hexInput').addEventListener('change', function () { setBase(this.value, 'hex'); });
    $('rgbInput').addEventListener('change', function () {
      var rgb = CM.parseRgbString(this.value);
      if (!rgb) { showNotice('RGB must look like rgb(230, 57, 70).', true); setBase(state.hex, null); return; }
      setBase(CM.rgbToHex(rgb.r, rgb.g, rgb.b), 'rgb');
    });
    $('hslInput').addEventListener('change', function () {
      var hsl = CM.parseHslString(this.value);
      if (!hsl) { showNotice('HSL must look like hsl(354, 79%, 56%).', true); setBase(state.hex, null); return; }
      setBase(CM.hslToHex(hsl.h, hsl.s, hsl.l), 'hsl');
    });
    $('copyHexBtn').addEventListener('click', function () { copyText(state.hex, 'HEX'); });
    $('copyRgbBtn').addEventListener('click', function () {
      var rgb = CM.hexToRgb(state.hex); copyText(CM.rgbString(rgb), 'RGB');
    });
    $('copyHslBtn').addEventListener('click', function () {
      var hsl = CM.hexToHsl(state.hex); copyText(CM.hslString(hsl), 'HSL');
    });
    $('randomBtn').addEventListener('click', function () {
      var hex = CM.rgbToHex(Math.floor(Math.random() * 256), Math.floor(Math.random() * 256), Math.floor(Math.random() * 256));
      setBase(hex, null);
      showNotice('Random colour: ' + hex);
    });

    document.querySelectorAll('input[name="scheme"]').forEach(function (r) {
      r.addEventListener('change', function () { state.scheme = this.value; generatePalette(); updateSimulator(); });
    });
    $('shufflePaletteBtn').addEventListener('click', function () { generatePalette(); updateSimulator(); });
    $('useFirstBtn').addEventListener('click', function () {
      if (state.palette.length) setBase(state.palette[0], null);
    });

    ['gradColor1', 'gradColor2', 'gradColor3'].forEach(function (id) {
      $(id).addEventListener('input', updateGradient);
    });
    $('gradColor3Enabled').addEventListener('change', function () {
      $('gradColor3').disabled = !this.checked;
      updateGradient();
    });
    $('gradAngle').addEventListener('input', updateGradient);
    $('copyGradientBtn').addEventListener('click', function () {
      copyText($('gradientCode').textContent, 'Gradient CSS');
    });
    $('swapGradientBtn').addEventListener('click', function () {
      var a = $('gradColor1').value, b = $('gradColor2').value;
      $('gradColor1').value = b; $('gradColor2').value = a;
      updateGradient();
    });

    $('fgColor').addEventListener('input', function () { $('fgHex').value = this.value.toUpperCase(); updateContrast(); });
    $('bgColor').addEventListener('input', function () { $('bgHex').value = this.value.toUpperCase(); updateContrast(); });
    $('fgHex').addEventListener('change', updateContrast);
    $('bgHex').addEventListener('change', updateContrast);
    $('swapContrastBtn').addEventListener('click', function () {
      var fg = $('fgHex').value, bg = $('bgHex').value;
      $('fgHex').value = bg; $('bgHex').value = fg;
      updateContrast();
    });
    $('copyRatioBtn').addEventListener('click', function () {
      copyText('Contrast ratio ' + $('contrastRatio').textContent + ' (' + $('fgHex').value + ' on ' + $('bgHex').value + ')', 'Contrast result');
    });

    $('savePaletteBtn').addEventListener('click', function () {
      var name = $('paletteName').value.trim();
      if (!name) { showNotice('Give your palette a name first.', true); $('paletteName').focus(); return; }
      var list = loadSaved();
      list.push({ name: name, base: state.hex, scheme: state.scheme, colors: state.palette.slice() });
      storeSaved(list);
      $('paletteName').value = '';
      renderSaved();
      showNotice('Palette "' + name + '" saved.');
    });
    $('exportPalettesBtn').addEventListener('click', exportSaved);
    $('importPalettesBtn').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function () {
      if (this.files && this.files[0]) importSaved(this.files[0]);
      this.value = '';
    });
    $('clearPalettesBtn').addEventListener('click', function () {
      if (!window.confirm('Delete all saved palettes?')) return;
      storeSaved([]);
      renderSaved();
      showNotice('All saved palettes deleted.');
    });

    setBase('#E63946', null);
    updateGradient();
    $('fgHex').value = '#14213D';
    $('bgHex').value = '#FFFFFF';
    updateContrast();
    renderSaved();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
