const files = import.meta.glob('../../node_modules/monaco-themes/themes/*.json');
const themeList = {};
Object.keys(files).forEach((path) => {
  const name = path.split('/').pop().replace(/\.json$/, '');
  if (name === 'themelist') return;
  themeList[name.toLowerCase().replace(/[^a-z0-9]+/g, '-')] = name;
});

export const BUILTIN_THEMES = [
  ['vs-dark', 'VS Code Dark+'],
  ['vs', 'VS Code Light+'],
  ['hc-black', 'High Contrast Black'],
];

export const EXTRA_THEMES = Object.entries(themeList).map(([key, name]) => [key, name]);

export async function applyIdeTheme(monaco, key) {
  if (!monaco || !key) return;
  if (BUILTIN_THEMES.some(([k]) => k === key)) {
    monaco.editor.setTheme(key);
    return;
  }
  const name = themeList[key];
  const loader = name && files[`../../node_modules/monaco-themes/themes/${name}.json`];
  if (!loader) {
    monaco.editor.setTheme('vs-dark');
    return;
  }
  const mod = await loader();
  monaco.editor.defineTheme(key, mod.default || mod);
  monaco.editor.setTheme(key);
}
