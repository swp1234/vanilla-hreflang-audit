# vanilla-hreflang-audit

Zero-dependency Node.js CLI & library for auditing static multi-locale HTML sites against common Google Search Console `hreflang` defects: `hreflang` links targeting `noindex` or `404` pages, missing `x-default`, and non-reciprocal alternates.

Built while auditing 12-locale static HTML hubs on [DopaBrain](https://dopabrain.com/).

## Install / Usage

```bash
npx vanilla-hreflang-audit ./public --origin=https://dopabrain.com --base-path=/portal/blog
```

```js
import { auditHreflangDirectory } from 'vanilla-hreflang-audit';

const report = auditHreflangDirectory('./dist', { origin: 'https://dopabrain.com' });
if (!report.ok) {
  console.error(report.issues);
  process.exit(1);
}
```

## License

MIT
