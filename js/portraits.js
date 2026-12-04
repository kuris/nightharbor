/* =========================================================
 *  절차적 SVG 초상화 — 2003 한국 고등학교 학생 · 교직원 · 방문객
 *  캐릭터별 고유 얼굴형, 헤어스타일(13종), 교복/체육복/사복, 안경/점/밴드/다크서클
 * ========================================================= */
window.Portraits = (() => {
  let uid = 0;

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function hairLayer(style, hair, gender, clipColor = '#b91c1c') {
    const back = [], front = [];
    switch (style) {
      case 'bob':
        back.push(`<path d="M58 98 C52 140 56 168 68 182 L132 182 C144 168 148 140 142 98Z" fill="${hair}"/>`);
        front.push(`<path d="M64 106 C62 62 84 54 100 54 C116 54 138 62 136 106 C130 82 118 74 100 76 C82 74 70 82 64 106Z" fill="${hair}"/>`);
        break;
      case 'long':
        back.push(`<path d="M54 94 C46 150 46 198 42 240 L158 240 C154 198 154 150 146 94Z" fill="${hair}"/>`);
        front.push(`<path d="M65 106 C62 60 85 53 100 53 C115 53 138 60 135 106 C128 80 116 74 100 76 C84 74 72 80 65 106Z" fill="${hair}"/>`);
        break;
      case 'wavy':
        back.push(`<path d="M52 94 Q42 140 50 185 Q42 215 48 240 L152 240 Q158 215 150 185 Q158 140 148 94Z" fill="${hair}"/>`);
        front.push(`<path d="M64 106 C62 60 84 53 100 53 C116 53 138 60 136 106 C126 78 112 75 100 79 C88 75 74 78 64 106Z" fill="${hair}"/>`);
        break;
      case 'ponytail':
        back.push(`<path d="M126 95 Q152 130 144 190" stroke="${hair}" stroke-width="15" fill="none" stroke-linecap="round"/>`);
        front.push(`<path d="M65 104 C62 62 84 54 100 54 C116 54 138 62 135 104 C128 80 116 74 100 75 C84 74 72 80 65 104Z" fill="${hair}"/>`);
        front.push(`<rect x="120" y="76" width="12" height="4" rx="2" fill="${clipColor}" transform="rotate(-18 126 78)"/>`);
        break;
      case 'twintail':
        back.push(`<path d="M64 106 Q44 148 52 204" stroke="${hair}" stroke-width="13" fill="none" stroke-linecap="round"/>`);
        back.push(`<path d="M136 106 Q156 148 148 204" stroke="${hair}" stroke-width="13" fill="none" stroke-linecap="round"/>`);
        front.push(`<path d="M64 106 C62 62 84 54 100 54 C116 54 138 62 136 106 C128 82 116 74 100 76 C84 74 72 82 64 106Z" fill="${hair}"/>`);
        break;
      case 'hime':
        back.push(`<path d="M54 96 L48 240 L152 240 L146 96Z" fill="${hair}"/>`);
        front.push(`<path d="M64 106 C62 58 84 52 100 52 C116 52 138 58 136 106 L132 146 L124 146 L124 84 L76 84 L76 146 L68 146Z" fill="${hair}"/>`);
        break;
      case 'parted':
        front.push(`<path d="M65 102 C63 58 84 50 100 50 C116 50 137 58 135 102 C128 76 116 72 106 72 C92 72 84 82 65 102Z" fill="${hair}"/>`);
        front.push(`<path d="M108 54 L104 75" stroke="${shade(hair, 0.25)}" stroke-width="1.6"/>`);
        break;
      case 'spiky':
        front.push(`<path d="M66 102 L62 66 L76 74 L84 48 L96 68 L106 46 L114 68 L128 52 L132 74 L138 66 L134 102 C126 78 114 73 100 73 C86 73 74 78 66 102Z" fill="${hair}"/>`);
        break;
      case 'bowl':
        front.push(`<path d="M64 102 C60 56 84 50 100 50 C116 50 140 56 136 102 L128 84 L72 84Z" fill="${hair}"/>`);
        break;
      case 'buzz':
        front.push(`<path d="M68 96 C68 58 84 54 100 54 C116 54 132 58 132 96 C128 78 116 72 100 72 C84 72 72 78 68 96Z" fill="${shade(hair, 0.1)}"/>`);
        break;
      case 'receding':
        front.push(`<path d="M66 104 C64 70 76 58 88 64 Q100 72 112 64 C124 58 136 70 134 104 C128 84 118 76 100 76 C82 76 72 84 66 104Z" fill="${hair}"/>`);
        break;
      case 'cap':
        front.push(`<path d="M68 96 C66 60 86 52 100 52 C114 52 134 60 132 96Z" fill="#243038"/>`);
        front.push(`<path d="M62 88 Q100 76 138 88 L146 95 Q100 84 58 95Z" fill="#182026"/>`);
        break;
      default: // short
        front.push(`<path d="M66 102 C64 60 84 52 100 52 C116 52 136 60 134 102 C128 80 116 74 100 74 C84 74 72 80 66 102Z" fill="${hair}"/>`);
        if (gender === 'm') {
          front.push(`<path d="M74 74 L82 86 L92 74 L102 86 L112 74 L124 85" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`);
        }
        break;
    }
    return { back: back.join(''), front: front.join('') };
  }

  function bodyLayer(L, form) {
    const parts = [];
    const role = L.role || 'student';
    const outfit = L.outfit || (role === 'nurse' ? 'nurse' : role === 'teacher' ? 'suit' : role === 'janitor' ? 'janitor' : role === 'parent' ? 'coat' : 'blazer');
    const c1 = L.cloth || (outfit === 'tracksuit' ? '#1e3a5f' : outfit === 'cardigan' ? '#7c6a58' : outfit === 'vest' ? '#243447' : outfit === 'hoodie' ? '#374151' : '#1b263b');
    const shirt = L.shirt || '#f1f5f9';
    const tie = L.tie || (L.gender === 'f' ? '#7f1d1d' : '#1e3a8a');

    if (form === 'ghost' || form === 'wonhon') {
      parts.push(`<path d="M18 240 C24 190 54 168 100 164 C146 168 176 190 182 240Z" fill="#cbd5e1"/>`);
      parts.push(`<path d="M84 166 L100 206 L116 166Z" fill="#94a3b8"/>`);
      return parts.join('');
    }

    if (outfit === 'tracksuit') {
      parts.push(`<path d="M18 240 C22 192 52 168 100 165 C148 168 178 192 182 240Z" fill="${c1}"/>`);
      parts.push(`<path d="M98 166 L98 240" stroke="#e2e8f0" stroke-width="3"/>`);
      parts.push(`<path d="M40 190 L28 240 M160 190 L172 240" stroke="#e2e8f0" stroke-width="4"/>`);
    } else if (outfit === 'sailor_1993') {
      parts.push(`<path d="M18 240 C22 192 52 168 100 165 C148 168 178 192 182 240Z" fill="#1e242b"/>`);
      parts.push(`<path d="M68 166 L100 208 L132 166 L124 166 L100 196 L76 166Z" fill="#e5e7eb"/>`);
      parts.push(`<path d="M92 198 L100 218 L108 198Z" fill="#7f1d1d"/>`);
    } else if (outfit === 'hoodie') {
      parts.push(`<path d="M18 240 C22 192 52 168 100 165 C148 168 178 192 182 240Z" fill="${c1}"/>`);
      parts.push(`<path d="M72 168 Q100 186 128 168" stroke="${shade(c1, -0.25)}" stroke-width="8" fill="none"/>`);
      parts.push(`<line x1="90" y1="180" x2="90" y2="215" stroke="#e2e8f0" stroke-width="2.5"/><line x1="110" y1="180" x2="110" y2="215" stroke="#e2e8f0" stroke-width="2.5"/>`);
    } else if (outfit === 'nurse') {
      parts.push(`<path d="M18 240 C22 192 52 168 100 165 C148 168 178 192 182 240Z" fill="#e2e8f0"/>`);
      parts.push(`<path d="M82 166 L100 214 L118 166Z" fill="#be8a8a"/>`);
    } else if (outfit === 'coat') {
      parts.push(`<path d="M18 240 C22 192 52 168 100 165 C148 168 178 192 182 240Z" fill="${L.cloth || '#5c4b3b'}"/>`);
      parts.push(`<path d="M84 166 L100 210 L116 166Z" fill="#d6d3cd"/>`);
    } else {
      parts.push(`<path d="M18 240 C22 192 52 168 100 165 C148 168 178 192 182 240Z" fill="${c1}"/>`);
      parts.push(`<path d="M82 166 L100 208 L118 166Z" fill="${shirt}"/>`);
      if (role === 'student') {
        if (L.gender === 'f') {
          parts.push(`<path d="M88 176 L100 184 L112 176 L108 192 L100 186 L92 192Z" fill="${tie}"/>`);
        } else {
          parts.push(`<path d="M97 174 L103 174 L105 206 L100 212 L95 206Z" fill="${tie}"/>`);
        }
        parts.push(`<rect x="122" y="194" width="22" height="9" rx="1.5" fill="#f8fafc" stroke="#475569" stroke-width="1"/>`);
      } else if (role === 'teacher' || role === 'staff') {
        parts.push(`<path d="M97 174 L103 174 L105 208 L100 214 L95 208Z" fill="${tie}"/>`);
      }
    }
    if (L.scarf) {
      parts.push(`<path d="M72 168 Q100 184 128 168 L124 184 Q100 198 76 184Z" fill="${L.scarf}"/>`);
    }
    return parts.join('');
  }

  function eyesLayer(expr, form) {
    const ink = '#141716';
    if (form === 'ghost' || form === 'wonhon') {
      return `<ellipse cx="85" cy="105" rx="6.5" ry="5" fill="#090b0a"/>
        <ellipse cx="115" cy="105" rx="6.5" ry="5" fill="#090b0a"/>
        <circle cx="85" cy="105" r="1.3" fill="#e2e8f0"/>
        <circle cx="115" cy="105" r="1.3" fill="#e2e8f0"/>
        <path d="M84 111 C82 124 86 135 83 148" stroke="#881337" stroke-width="2.2" fill="none"/>
        <path d="M116 111 C118 124 114 135 117 148" stroke="#881337" stroke-width="2.2" fill="none"/>`;
    }
    if (form === 'anomaly') {
      return `<circle cx="85" cy="105" r="5" fill="#111"/><circle cx="115" cy="105" r="5" fill="#111"/>
        <circle cx="85" cy="105" r="1.8" fill="#4ade80"/><circle cx="115" cy="105" r="1.8" fill="#4ade80"/>
        <path d="M76 96 L93 99 M107 99 L124 96" stroke="#111" stroke-width="2.5"/>`;
    }
    if (expr === 'sad') {
      return `<ellipse cx="85" cy="105" rx="3.4" ry="2.6" fill="${ink}"/><ellipse cx="115" cy="105" rx="3.4" ry="2.6" fill="${ink}"/>
        <path d="M77 97 Q85 96 92 92 M108 92 Q115 96 123 97" stroke="#222" stroke-width="2.2" fill="none"/>`;
    }
    if (expr === 'shifty') {
      return `<ellipse cx="87" cy="105" rx="3.4" ry="2.6" fill="${ink}"/><ellipse cx="117" cy="105" rx="3.4" ry="2.6" fill="${ink}"/>
        <path d="M77 95 L93 98 M107 98 L123 95" stroke="#222" stroke-width="2.4" fill="none"/>`;
    }
    if (expr === 'tired') {
      return `<ellipse cx="85" cy="106" rx="3.6" ry="2.2" fill="${ink}"/><ellipse cx="115" cy="106" rx="3.6" ry="2.2" fill="${ink}"/>
        <path d="M78 112 Q85 115 92 112 M108 112 Q115 115 122 112" stroke="#64748b" stroke-width="1.5" fill="none" opacity=".6"/>
        <path d="M77 96 L93 96 M107 96 L123 96" stroke="#222" stroke-width="2.1" fill="none"/>`;
    }
    return `<ellipse cx="85" cy="105" rx="3.6" ry="2.8" fill="${ink}"/><ellipse cx="115" cy="105" rx="3.6" ry="2.8" fill="${ink}"/>
      <path d="M77 95 Q85 92 93 95 M107 95 Q115 92 123 95" stroke="#222" stroke-width="2.3" fill="none"/>`;
  }

  function render(look, form) {
    const id = ++uid;
    const L = Object.assign({
      skin: '#e6c5a8', hair: '#161618', style: 'short', gender: 'm',
      role: 'student', expr: 'calm', glasses: false, bg: '#18241e'
    }, look || {});

    let skin = L.skin;
    let style = L.style;
    if (form === 'ghost' || form === 'wonhon') {
      skin = '#cbd5e1';
      if (L.gender === 'f' && style !== 'bob') style = 'long';
    } else if (form === 'anomaly') {
      skin = '#d1d5db';
    }

    const skinShade = shade(skin, -0.15);
    const hh = hairLayer(style, L.age === 'old' ? '#7a7d7b' : L.hair, L.gender, L.clip || '#b91c1c');
    const P = [];

    // 2003 증명사진 / 복도 배경 그라데이션
    P.push(`<defs><radialGradient id="pbg${id}" cx="50%" cy="40%" r="70%"><stop offset="0%" stop-color="${L.bg}"/><stop offset="100%" stop-color="#090d0b"/></radialGradient></defs>`);
    P.push(`<rect width="200" height="240" fill="url(#pbg${id})"/>`);

    if (form) {
      P.push(`<circle cx="100" cy="116" r="92" fill="${form === 'anomaly' ? '#4ade80' : '#94a3b8'}" opacity=".12"/>`);
    }
    P.push(hh.back);
    P.push(bodyLayer(L, form));
    P.push(`<path d="M87 128 L87 168 Q100 176 113 168 L113 128Z" fill="${skinShade}"/>`);
    P.push(`<ellipse cx="69" cy="107" rx="5" ry="9" fill="${skinShade}"/><ellipse cx="131" cy="107" rx="5" ry="9" fill="${skinShade}"/>`);
    const rx = L.faceW || (L.gender === 'f' ? 30 : 32);
    P.push(`<ellipse cx="100" cy="103" rx="${rx}" ry="${L.faceH || 37}" fill="${skin}"/>`);
    P.push(eyesLayer(L.expr, form));
    P.push(`<path d="M100 106 Q97 116 100 119 Q103 119 105 117" stroke="${shade(skin, -0.28)}" stroke-width="1.8" fill="none"/>`);

    if (L.mole) P.push(`<circle cx="116" cy="116" r="1.4" fill="#3a261d"/>`);
    if (L.freckles) P.push(`<g fill="#8c5a44" opacity=".55"><circle cx="79" cy="114" r="1"/><circle cx="83" cy="116" r="1"/><circle cx="117" cy="114" r="1"/><circle cx="121" cy="116" r="1"/></g>`);
    if (L.bandaid) P.push(`<rect x="111" y="109" width="13" height="5" rx="1.5" fill="#e8d6b9" stroke="#bfa782" stroke-width=".8" transform="rotate(-14 117 111)"/>`);

    if (form === 'anomaly') {
      P.push(`<path d="M88 122 Q100 133 112 122" stroke="#111" stroke-width="2.4" fill="none"/>`);
    } else if (L.expr === 'sad' || L.expr === 'tired') {
      P.push(`<path d="M93 126 Q100 121 107 126" stroke="#7c473e" stroke-width="2" fill="none"/>`);
    } else {
      P.push(`<path d="M93 124 Q100 127 107 124" stroke="#7c473e" stroke-width="2" fill="none"/>`);
    }

    if (L.glasses === 'round') {
      P.push(`<circle cx="84" cy="105" r="10.5" fill="none" stroke="#334155" stroke-width="1.8"/>`);
      P.push(`<circle cx="116" cy="105" r="10.5" fill="none" stroke="#334155" stroke-width="1.8"/>`);
      P.push(`<line x1="94.5" y1="105" x2="105.5" y2="105" stroke="#334155" stroke-width="1.8"/>`);
    } else if (L.glasses) {
      P.push(`<rect x="74" y="98" width="21" height="14" rx="3" fill="none" stroke="#334155" stroke-width="2"/>`);
      P.push(`<rect x="105" y="98" width="21" height="14" rx="3" fill="none" stroke="#334155" stroke-width="2"/>`);
      P.push(`<line x1="95" y1="104" x2="105" y2="104" stroke="#334155" stroke-width="2"/>`);
    }

    P.push(hh.front);
    return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${P.join('')}</svg>`;
  }

  return { render };
})();
