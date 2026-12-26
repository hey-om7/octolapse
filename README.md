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

Lossless export uses H.264 RGB with `CRF 0`, so decoded pixels are preserved without resizing. The stream is explicitly tagged as full-range sRGB so players do not apply incorrect BT.601/limited-range color conversion. This is a losslessly compressed MP4 rather than an uncompressed video stream. Some legacy players do not support H.264 RGB/4:4:4; VLC, current Chrome, and modern editors are recommended.
