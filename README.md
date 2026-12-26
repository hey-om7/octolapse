# Octolapse

A lightweight, private browser app for turning 3D-print photos into a smooth MP4 timelapse.

## Features

- Drag, drop, browse, or paste JPEG, PNG, and WebP frames
- Natural filename ordering with drag-to-reorder timeline
- 12, 24, 30, and 60 fps preview and export
- Original-resolution, lossless H.264 RGB MP4 export
- Local-only processing with FFmpeg WebAssembly
- Responsive, static GitHub Pages deployment

## Development

```bash
npm install
npm run dev
```

Create a production build with:

```bash
npm run build
```

## GitHub Pages

Push to a `main` branch and enable **GitHub Actions** as the Pages source in repository settings. The included workflow builds and deploys the `dist` directory.

## Codec note

Each source is decoded by the browser—the same pixels shown in the preview—and stored as a lossless PNG before encoding. No visual filter or resize is applied. Export then uses H.264 RGB with `CRF 0` and explicit full-range sRGB metadata, without another image color conversion. MP4 still uses lossless compression, but the decoded frame pixels are preserved. Some legacy players do not support H.264 RGB/4:4:4; VLC, current Chrome, and modern editors are recommended.
