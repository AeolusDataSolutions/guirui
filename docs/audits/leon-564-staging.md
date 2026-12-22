# LEON-564 staging results

[Staging CI and rollout](https://github.com/AeolusDataSolutions/guirui/actions/runs/50951010402) passed for c5ec504b including both regional mobile checks. Production skipped. [Baseline audit](2026-12-21-staging-expanded.md) · [Final measurements](leon-564-staging.csv)

| Constrained mobile | Baseline LCP | Final median | Range |
|---|---:|---:|---:|
| staging.guiruimatcha.com/us/brew | 8562.0 ms | 1912 ms | 1864–2112 ms |
| staging.guiruimatcha.com/us/origin | 9208.0 ms | 1636 ms | 1560–1908 ms |
| staging-wholesale.guiruimatcha.com/ | 1928 ms | 1552 ms | 1520–1696 ms |
| staging-wholesale.guiruimatcha.com/us/apply | 2008 ms | 1684 ms | 1676–1696 ms |

| Cold mobile | Before | After | Reduction |
|---|---:|---:|---:|
| /origin | 1678 KB | 388 KB | 76.9% |
| /brew | 1535 KB | 463 KB | 69.9% |
| /journal | 715 KB | 394 KB | 44.9% |
| /guides | 951 KB | 396 KB | 58.4% |

Five fresh mobile contexts per constrained route, compared with two retail and three wholesale baseline runs. Same 390 × 844 screen at 3×, 150 ms latency, 1.6 Mbps down and 4× CPU slowdown. Cold transfer uses one unthrottled run per route. Lab measurements only. Production image transformation and real traffic may differ.

The 16-route cold and repeat sweep showed no HTTP failures, page exceptions or CSP violations. The wholesale cache cookie had Secure, HttpOnly and SameSite=Lax on US, Canada, application and sign-in redirect responses. The deployment gate checked regional product and refill rendering, mobile images and native field recovery when Stripe is blocked or delayed.

Server analytics are disabled on staging. Production subscribers send minimal conversion data with event-specific deduplication, without customer identifiers and attribution. Delivery is best effort. Error handling is covered by synthetic redaction tests. Authenticated role boundaries, payment completion, dependency triage and restore drills remain separate checks. No live orders or applications were submitted.
