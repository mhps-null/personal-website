// High-craft multi-shade 16x16 pixel-art SVG sprite renderer
// Every sprite uses explicit dark pixel outlines, highlights, and midtones
// rendered with shape-rendering="crispEdges" for authentic 16-bit desktop craft.

const PALETTES = {
  haris: {
    k: "#1A1E28", // outline
    w: "#FFFDF7", // bright paper
    p: "#EAE4D6", // paper shade
    s: "#C9C0AE", // shadow fold
    b: "#2563EB", // cobalt accent
    c: "#60A5FA", // light blue highlight
    t: "#475569", // text lines
    r: "#E15B47", // bookmark ribbon
  },
  projects: {
    k: "#1A1E28",
    y: "#F5C451", // bright folder gold
    g: "#DCA02E", // folder mid
    d: "#A97117", // folder dark
    l: "#FDE68A", // highlight edge
    w: "#FFFDF7", // inner document peek
    b: "#3B82F6", // blue tab sticker
  },
  queens: {
    k: "#1A1E28",
    y: "#FACC15", // bright crown gold
    g: "#D99116", // mid gold
    d: "#9A5B0B", // dark gold
    h: "#FEF08A", // specular shine
    r: "#EF4444", // ruby jewel
    b: "#3B82F6", // sapphire jewel
    c: "#10B981", // emerald jewel
    p: "#312E81", // velvet base
  },
  custompc: {
    k: "#1A1E28",
    w: "#F8FAFC", // matte white case
    l: "#E2E8F0", // light grey shade
    m: "#94A3B8", // bezel shadow
    d: "#1E293B", // tempered glass interior
    n: "#0F172A", // deep interior
    c: "#38BDF8", // cyan rgb highlight
    a: "#FB923C", // amber rgb highlight
    g: "#64748B", // gpu metallic
  },
  skills: {
    k: "#1A1E28",
    g: "#F59E0B", // gold pins
    h: "#FDE68A", // pin shine
    d: "#1E293B", // silicon die dark
    m: "#334155", // chip body
    l: "#475569", // chip bevel
    c: "#38BDF8", // circuit trace
    e: "#34D399", // emerald core
  },
  playground: {
    k: "#1A1E28",
    w: "#E2E8F0", // monitor bezel
    m: "#94A3B8", // bezel shade
    d: "#0F172A", // crt screen
    g: "#22C55E", // heatmap bright
    e: "#15803D", // heatmap mid
    t: "#166534", // heatmap low
    c: "#38BDF8", // cursor glint
    r: "#EF4444", // power led
  },
  schedule: {
    k: "#1A1E28",
    r: "#DC4C3E", // calendar top red
    h: "#F87171", // top highlight
    w: "#FFFDF7", // page white
    p: "#E5DFD3", // shade
    b: "#2563EB", // selected slot
    t: "#64748B", // grid cells
    s: "#94A3B8", // metal rings
  },
  contact: {
    k: "#1A1E28",
    w: "#FFFDF7", // envelope bright
    p: "#EBE5D8", // envelope mid
    s: "#C9C0AF", // envelope crease
    b: "#2563EB", // cobalt seal
    c: "#60A5FA", // seal glint
    r: "#E15B47", // airmail stripe
  },
  terminal: {
    k: "#1A1E28",
    l: "#CBD5E1", // titlebar light
    m: "#64748B", // frame shade
    d: "#0F172A", // terminal dark
    n: "#1E293B", // inner bevel
    g: "#4ADE80", // phosphor prompt
    c: "#38BDF8", // cursor bar
    r: "#F87171", // dot
    y: "#FBBF24", // dot
  },
  synth: {
    k: "#1A1E28",
    m: "#334155", // chassis slate
    l: "#64748B", // top highlight
    d: "#1E293B", // deep bezel
    w: "#F8FAFC", // white keys
    b: "#0F172A", // black keys
    c: "#38BDF8", // lcd spectrum
    g: "#4ADE80", // lcd peak
    o: "#FB923C", // knob orange
  },
  github: {
    k: "#1A1E28",
    d: "#1E293B",
    m: "#334155",
    w: "#F8FAFC",
    c: "#94A3B8",
  },
  doc: {
    k: "#1A1E28",
    w: "#FFFDF7",
    p: "#E2DDD0",
    b: "#1E56C5",
    t: "#475569",
  },
};

const SPRITES = {
  haris: [
    "..kkkkkkkkkk....",
    ".kwwwwwwwrkk....",
    ".kwwwwwwwrkpk...",
    ".kwbbwwwwrkppk..",
    ".kwbcwwwwkkkkk..",
    ".kwwwwwwwppwwk..",
    ".kwttttttwwwwk..",
    ".kwwwwwwwwwwwk..",
    ".kwttttttttwwk..",
    ".kwwwwwwwwwwwk..",
    ".kwtttttwwwwwk..",
    ".kwwwwwwwwwwwk..",
    ".kwttttttwwbbk..",
    ".kpppppppppppk..",
    "..kkkkkkkkkkk...",
    "................",
  ],
  projects: [
    "................",
    ".kkkkkk.........",
    "kllllllk........",
    "kyyyyyykkkkkkkk.",
    "kywwwwwwwwwwwwk.",
    "kywbbbbwwwwwyyk.",
    "kkkkkkkkkkkkkkkg",
    "kllllllllllllllk",
    "kyyyyyyyyyyyyygk",
    "kyyyyyyyyyyyyygk",
    "kyyyyyyyyyyyyygk",
    "kyyyyyyyyyyyyygk",
    "kggggggggggggggk",
    "kddddddddddddddk",
    ".kkkkkkkkkkkkkk.",
    "................",
  ],
  queens: [
    "................",
    ".......kk.......",
    "..kk..khhk..kk..",
    ".khhk.khyk.khhk.",
    ".khyk.kygk.kygk.",
    ".kyykkyyykkyygk.",
    ".kyyryybyycyygk.",
    ".kyyyyyyyyyyygk.",
    ".kgyyyyyyyyyggk.",
    ".kggyyyyyyyggdk.",
    "..kddddddddddk..",
    "..kppppppppppk..",
    "..kpypypypyppk..",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
  ],
  custompc: [
    "..kkkkkkkkkkkk..",
    ".kwwwwwwwwwwwwk.",
    ".kwkddddddddkwk.",
    ".kwkdnnccnnmkwk.",
    ".kwkdnnaannmkwk.",
    ".kwkdnnnnnnmkwk.",
    ".kwkdggggggmkwk.",
    ".kwkdgcaaagmkwk.",
    ".kwkdnnnnnnmkwk.",
    ".kwkllllllllkwk.",
    ".kwkdnnmmnnmkwk.",
    ".kwkddddddddkwk.",
    ".kllllllllllllk.",
    "..kkmmmmmmmmkk..",
    "..kk........kk..",
    "................",
  ],
  skills: [
    "....k..k..k.....",
    "...kg.kg.kg.....",
    "..kkkkkkkkkkk...",
    ".klllllllllllk..",
    "kglkddddddddklgk",
    ".k.kdccddccdk.k.",
    "kglkdcdeedcdklgk",
    ".k.kdcdeedcdk.k.",
    "kglkdcdeedcdklgk",
    ".k.kdccddccdk.k.",
    "kglkddddddddklgk",
    ".kmmmmmmmmmmmk..",
    "..kkkkkkkkkkk...",
    "...kg.kg.kg.....",
    "....k..k..k.....",
    "................",
  ],
  playground: [
    ".kkkkkkkkkkkkkk.",
    "kwwwwwwwwwwwwwwk",
    "kwddddddddddddwk",
    "kwdtdgdgdtdgddwk",
    "kwdddedgdedgddwk",
    "kwdgdtdgdtdeddwk",
    "kwdddedgddgdddwk",
    "kwdddcddddddddwk",
    "kwddddddddddddwk",
    "kmmmmmmmmmmmrrmk",
    ".kkkkkkkkkkkkkk.",
    ".....kmmmmk.....",
    "....kwwwwwwk....",
    "...kmmmmmmmmk...",
    "...kkkkkkkkkk...",
    "................",
  ],
  schedule: [
    "...kk......kk...",
    "..kskkkkkkksk...",
    ".krrkrrrrrkrrk..",
    ".khhhhhhhhhhhk..",
    ".krrrrrrrrrrrk..",
    ".kkkkkkkkkkkkk..",
    ".kwwwwwwwwwwwk..",
    ".kwttwttwbbwwk..",
    ".kwttwttwbbwwk..",
    ".kwwwwwwwwwwwk..",
    ".kwttwttwttwwk..",
    ".kwttwttwttwwk..",
    ".kpppppppppppk..",
    "..kkkkkkkkkkk...",
    "................",
    "................",
  ],
  contact: [
    "................",
    "................",
    ".kkkkkkkkkkkkkk.",
    "kwwwwwwwwwwwwwwk",
    "kwwkwwwwwwwwkwwk",
    "kwwwkwwwwwwkwwwk",
    "kwwwwkwwwwkwwwwk",
    "kwwwwwkbbkwwwwwk",
    "kwwwwkbcbbkwwwwk",
    "kwwwkwwkkwwkwwwk",
    "kwwkppppppppkwwk",
    "kwkppppppppppkwk",
    "kssssssssssssssk",
    ".kkkkkkkkkkkkkk.",
    "................",
    "................",
  ],
  terminal: [
    ".kkkkkkkkkkkkkk.",
    "kllllllllllllllk",
    "klrlyllllllllllk",
    "kkkkkkkkkkkkkkkk",
    "kddddddddddddddk",
    "kddgdddddddddddk",
    "kdddgddddddddddk",
    "kddddgdddddddddk",
    "kdddgddccccddddk",
    "kddgdddddddddddk",
    "kddddddddddddddk",
    "kddgggdddggddddk",
    "knnnnnnnnnnnnnnk",
    ".kkkkkkkkkkkkkk.",
    "................",
    "................",
  ],
  synth: [
    "................",
    ".kkkkkkkkkkkkkk.",
    "kllllllllllllllk",
    "klkddddddddkoolk",
    "klkdcdgdcddkoolk",
    "klkdccggccdkmmlk",
    "klkddddddddkmmlk",
    "kmmmmmmmmmmmmmmk",
    "kwwbwwbwwbwwbwwk",
    "kwwbwwbwwbwwbwwk",
    "kwwbwwbwwbwwbwwk",
    "kwwwwwwwwwwwwwwk",
    "kddddddddddddddk",
    ".kkkkkkkkkkkkkk.",
    "................",
    "................",
  ],
  github: [
    "....kkkkkkkk....",
    "..kkddddddddkk..",
    ".kddddddddddddk.",
    ".kddwwddddwwddk.",
    "kdddwwwddwwwdddk",
    "kdddwwwwwwwwdddk",
    "kddwwwwwwwwwwddk",
    "kddwwwwwwwwwwddk",
    "kdddwwwwwwwwdddk",
    ".kdddwwwwwwdddk.",
    ".kddwwwwwwddddk.",
    "..kddwwwwwwddk..",
    "...kddwwwwddk...",
    "....kkwwwwkk....",
    "......kkkk......",
    "................",
  ],
  doc: [
    "..kkkkkkkkkk....",
    ".kwwwwwwwwwwk...",
    ".kwbbbbbbbbwk...",
    ".kwwwwwwwwwwk...",
    ".kwttttttttwk...",
    ".kwwwwwwwwwwk...",
    ".kwttttttttwk...",
    ".kwwwwwwwwwwk...",
    ".kwttttttwwwk...",
    ".kwwwwwwwwwwk...",
    ".kwbbbbwwttwk...",
    ".kppppppppppk...",
    "..kkkkkkkkkk....",
    "................",
    "................",
    "................",
  ],
};

const iconCache = new Map();

export function getPixelIconSVG(name, size = 32) {
  const key = `${name}:${size}`;
  if (iconCache.has(key)) return iconCache.get(key);

  const grid = SPRITES[name] || SPRITES.haris;
  const pal = PALETTES[name] || PALETTES.haris;
  const rects = [];

  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !pal[ch]) {
        x++;
        continue;
      }
      // Run-length horizontal merge for cleaner, lighter SVG DOM
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run++;
      rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${pal[ch]}"/>`);
      x += run;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${rects.join("")}</svg>`;
  iconCache.set(key, svg);
  return svg;
}
