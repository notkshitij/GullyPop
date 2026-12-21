# GullyPop · Business Finder

Search Rajasthan businesses and education listings, bookmark results locally and export filtered CSV files.

## Licensing

The [MIT license](LICENSE) covers only the original application code, scripts and tests. It does not relicense the datasets, artwork or third-party components.

- [Education records](public/education-credits.txt) retain their source terms, including ODbL for the school subset.
- [Overture Places](public/places-licenses.txt) and other business records retain their original terms. Check provider, license and source fields before reuse. IndiaRestros listings include some OpenStreetMap data © OpenStreetMap contributors under ODbL 1.0.
- The same data terms apply to CSV exports.

## Development

Run `npm ci` and `npm run dev`. Use `npm run build` to generate `dist/`. See [browser tests](tests/README.md).

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
