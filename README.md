# Octolapse

A lightweight, private browser app for turning 3D-print photos into a smooth MP4 timelapse.

## Features

- Drag, drop, browse, or paste JPEG, PNG, and WebP frames
- Natural filename ordering with drag-to-reorder timeline
- 12, 24, 30, and 60 fps preview and export
- Original-resolution, near-lossless H.264 MP4 export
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

Each source is decoded by the browser—the same pixels shown in the preview—and stored as a lossless PNG before encoding. No visual filter or resize is applied. Export then uses H.264 High profile, `CRF 4`, YUV 4:2:0 with a BT.709 matrix and sRGB transfer metadata.

The video is near-lossless, not bit-for-bit: color is stored at half resolution and RGB/YUV conversion can shift values slightly. RGB H.264 (`libx264rgb`) would be exact, but many players (including macOS) misread it and show a strong color cast. Images with an odd width or height get one repeated edge pixel, because 4:2:0 requires even dimensions.
