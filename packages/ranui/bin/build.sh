set -e
# Without this a failed vite build leaves an incomplete dist/ behind while the
# script runs on and still exits 0, so the breakage surfaces in a downstream package.

bin=./node_modules/.bin
dist=./dist

# build es (split per component, cleans dist/)
$bin/vite build -c ./build/config.es.ts
# build standalone IIFE bundles unless skipped (ESM-only slim builds / @alixex/ranui-cdn split)
if [ "${RANUI_SKIP_IIFE:-0}" != "1" ]; then
  $bin/vite build -c ./build/config.bundle.ts
  $bin/tsx ./bin/build-iife.ts
fi

$bin/tsc --declaration --emitDeclarationOnly --outDir ./dist --project tsconfig.build.json

# tsc emits the `@/` aliases verbatim — a declaration file carries no `paths`, so a
# consumer resolving them against their own config finds nothing and every published type
# degrades to `any`. Rewrite them to relative specifiers.

cp tsconfig.json ./dist
cp typings.d.ts typings-elements.generated.d.ts ./dist

# ship the self-hosted Geist faces (fonts.css + variable *.woff2 + OFL license)
# as dist/fonts/ — consumed via the "./fonts" package export or by copying the
# directory wholesale (URLs inside fonts.css are relative to it).
mkdir -p $dist/fonts
cp fonts/fonts.css fonts/Geist-Variable.woff2 fonts/GeistMono-Variable.woff2 fonts/OFL-LICENSE.txt $dist/fonts/

# Load public browser augmentations once. Build-only asset declarations stay private.
printf "\nimport './typings.js';\n" >> "$dist/index.d.ts"

# Normalize ESM declaration imports for consumers.
node ../../bin/prepare-declarations.ts dist .

# Include attributions embedded inside upstream media prebundles (when IIFE bundles were built).
if [ "${RANUI_SKIP_IIFE:-0}" != "1" ]; then
  node ./bin/copy-bundled-notices.ts
fi
