# SVGOMG (Takosumi / Takoform Edge)

Visual SVG optimizer and inspector powered by SVGO, running 100% client-side in the browser.

This repository packages the upstream [jakearchibald/svgomg](https://github.com/jakearchibald/svgomg) client-side web application built from source for one-click deployment on **Takosumi** and **Takoform Edge** using a **static-only `WorkerVersion`** (`handlers = []`, zero Worker code bundles, zero WfP scripts).

## Upstream Attribution & License

- **Upstream project**: [jakearchibald/svgomg](https://github.com/jakearchibald/svgomg)
- **Upstream author**: Jake Archibald
- **License**: `MIT` (see the upstream `LICENSE` file in this repository)

## Deployment Architecture

The OpenTofu module under [`deploy/takoform-edge-v1/`](deploy/takoform-edge-v1/) provisions a pure static-asset Edge Worker using `registry.opentofu.org/takos-inc/edge` (`v1.0.1`):

- `edge_module_worker.app`
- `edge_static_asset_bundle.assets` (immutable `StaticAssetBundle/1.0.0` pinned by Git commit SHA and SHA-256 digest)
- `edge_worker_version.app` (`handlers = []`, `run_worker_first = false`, `not_found_handling = "single_page_application"`, zero Worker scripts)
- `edge_worker_deployment.app` (`weight = 10000`)
- `edge_worker_endpoint.app`

## Build Notes

Built from upstream source with `npm install --include=dev && npm run build` (`gulp clean-build`). Source map (`.map`) files and upstream Android assetlinks metadata were omitted from the static bundle; all runtime JS/CSS/Web Worker/font/icon assets are preserved intact.

## Validation

```sh
cd deploy/takoform-edge-v1
tofu init -backend=false
tofu validate
```
