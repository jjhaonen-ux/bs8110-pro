# Phase 12 benchmark register

`npm test` runs the same matrix displayed by Settings → Verification. Fixtures exercise selected engine outputs only. Numerical comparison uses `|engine − reference| / |reference|`; absolute residual tolerance is `1e−7` for force/moment equilibrium at zero. Other exact values allow only floating-point noise. These are regression examples, not a design approval or a certification of code coverage.

## Published worked examples

Source: Mohamed Elhassan, *Reinforced Concrete Design: Worked Examples to BS 8110*, University of Khartoum (2018), [author-uploaded publication listing](https://www.researchgate.net/publication/358242778_Reinforced_Concrete_Design_Worked_examples_to_BS_8110) and [readable copy](https://studylib.net/doc/27539553/design-of-structural-members-as-per-bs-8110). Use the edition in the source. This app uses steel γm = 1.05 and code-rounded 0.95fy; sources using 0.87fy are not interchangeable.

| Example | Compared | Mapping and limits |
|---|---|---|
| 2, pp. 2–3 | Singly reinforced beam M, K, z, As, actual L/d | Enter reported d = 550 mm, b = 250 mm and Gk including beam weight. K is published truncated (0.079), so this one comparison has 2% tolerance. The source's tabulated K′ is 0.156. |
| 3, pp. 4–5 | Doubly reinforced beam K, z, As, As′ | Use the published effective depths d = 564 mm and d′ = 36 mm (not the centroid of a subsequently selected multi-layer bar arrangement). |
| 4, pp. 6–7 | Table 3.5 envelope moments at end-span sagging, internal-span sagging and first internal support | Compare coefficients applied to the stated 208 kN/m and 6 m spans, not the later T-section design nor a simultaneous set of reactions. |
| 6, p. 11 | One-way end-span w and sagging moment | Keep 6 m effective span; 13 m transverse dimension supplies a one-way bay within the method's area limit. |
| 7, pp. 13–14 | Two-way slab positive and negative X moments | 7 × 7 m corner panel with two adjacent discontinuous edges, 250 mm slab. In the app Gk excludes self-weight, so 1.5 kPa = 7.5 − 6.0. |
| 8, p. 17 | Flat slab Veff, perimeter and v at 1.5d | 7 × 7 m interior panel, concentric model with the published 1.15 effective factor, 500 mm column and published mean d = 260 mm. Not a verification of the example's strip bending designs or punching reinforcement layout. |
| 13, p. 25 | Short column classification and M demand | Uses the published 400 × 400 mm, 1500 kN and 150 kN·m input. Clear height is an assumed 3 m with braced end conditions for this fixture. The chart-sized reinforcement is not compared to the program's forward resistance check. |
| 15, p. 27 | Slender classification, effective length and preliminary Madd | Compare the published 8 m, b = 250 mm, h = 500 mm, N = 1500 kN, **K = 1** step. It is not the subsequently reduced K chart step or a replication of separate end moments. |
| 17, pp. 30–31 | Pad qSLS, shear at d, and at 1.5d | Compare published Y beam shear. The source includes assumed footing weight for gross service sizing and omits it for ULS, while the app works with net pressure; qSLS is recalculated net. The reference's punching example uses 476 mm; the fixture uses the mean of both bar layers (484 mm), recalculated at 1.5d. The app displays 0.20 MPa at its 2-decimal output precision (hand result 0.19705). |

## Independent hand checks and source differences

- Example 2 shear: `0.79/1.25 × (100×628.4/(250×550))^(1/3) × 1 × (30/25)^(1/3) = 0.5173153 MPa`. Use Table 3.8 with minimum links; the printed source rounds or substitutes different intermediate values. For deflection use the published 836 and 942.6 mm² and the printed Table 3.10 expression: `fs = 2×460×836/(3×942.6) = 271.9853 MPa` and allowable `L/d = 21.3647`. The example's printed `fs = 407.98` and `L/d = 14.5` are inconsistent with that expression and are not used as expected values.
- Continuous elastic equilibrium: three equal 5 m spans, 20 kN/m throughout, pin ends and constant EI. The three-moment equations give interior moments −50 kN·m, outer reactions 40 kN and internal reactions 110 kN, with peak +40 kN·m at x = 2 m on the end span.
- Column interaction: 350 × 450 mm C35, 4T20 with centres 53 mm from the edges; at neutral axis 150 mm the equivalent rectangular block is 135 mm deep, `C = 0.45×35×350×135`. The two steel layers develop ±437 MPa before concrete displacement, giving `N = 734.291483 kN` and `MR = 209.961284 kN·m` about the X axis. This is the Phase 8 interaction routine, not an endorsement of every column case.
- Footing net service pressure `(1000+500)/5.76 = 260.4167 kPa`. Punching above uses `qu = 2200/5.76 kPa`, perimeter side `0.5+3×0.484 = 1.952 m` and `V = qu×(5.76−1.952²)`.
- Dry wall uses Rankine Ka = 1/3 and 1 m strip. Concrete base, concrete stem and retained soil weigh 33.75, 25.35 and 111.15 kN/m with centroid arms 1.5625, 1.0625 and 2.175 m. Lateral resultant is 31.6875 kN/m at (3.25/3 + 0.45) m above toe underside. Restore/overturn = 6.61528 and friction at µ = 0.55 / thrust = 2.95503. These are input-specific stability checks, not BS 8002 verification.
- Table 3.27: C30 high-bond Type 2 T16 and a single 1.4 lap condition. Coefficients 40, 56, 32, 40 bar diameters for tension anchorage, tension lap, compression anchorage and compression lap respectively.
- Concrete recipe: 1.54 m³ dry volume split into seven parts, 1440 kg/m³ assumed loose cement density and water/cement 0.50. Quantity model only. Rectangular excavation and backfill separately exercise geometry and bulking. Supervision reference is a manually counted five-item fixture with two PASS and two open issues.
