# Environmental impact estimates

The `/classify` response includes `environmental_impact`. Estimates describe a
conditional cotton-reference reuse scenario. They do not establish actual
fabric, mass, reuse, avoided purchases or confirmed savings. The classifier
only identifies visual categories. Hoodie and jacket distinctions are not
available in its outerwear labels.

## References and units

- WRAP, [Valuing Our Clothes: the cost of UK fashion (2017)](https://www.readkong.com/page/valuing-our-clothes-the-cost-of-uk-fashion-1496946)
  describes UK clothing footprints and the benefits of longer use. It does
  not supply the category factors used here.
- WRAP, [clothing reuse guidance](https://ckh.wrap.org.uk/clothingKnowledgeHub/detail/147)
  reports approximately 28% displacement of new UK clothing purchases by
  second-hand purchases. This survey-based rate is a scenario assumption.
- Green Story, [Comparative LCA of Resale vs Linear Clothing Systems (2022)](https://cf-assets-tup.thredup.com/about/pwa/LCAReport-ResaleTextiles-ThredUP-101022.pdf),
  Table 1, gives representative category masses in kg per garment and material
  compositions. EcoThread uses the masses as proxies, including tees/tanks,
  tops/shirts, dresses, pants, skirts, shorts and coats/jackets. Sleeve variants
  share the corresponding reference mass. These are not measured masses.
  Standalone named hoodies use the sweatshirt/fleece mass of 0.45 kg and
  a knit-shirt fabric proxy. Named jeans use the study's 0.35 kg jeans mass.
- Cotton Incorporated / The Cotton Foundation, [Life Cycle Assessment of Cotton Fiber & Fabric (2016)](https://resource.cottoninc.com/LCA/2016-LCA-Full-Report-Update.pdf),
  Table 4-2, reports global mean cultivation GWP without biogenic carbon
  credit of 1,326 kg CO₂e per 1,000 kg cotton fiber and blue water consumption
  of 1,559 m³ per 1,000 kg fiber. Tables 4-3, 4-4 and 4-5 report textile
  manufacturing impacts for collared knit shirt, knit tee and woven pant
  fabric respectively. GWP is 10,184, 10,169 and 10,701 kg CO₂e per 1,000 kg
  fabric. Blue water consumption is 237,484 and 237,132 kg water and 182 m³
  water per 1,000 kg fabric respectively. Blue water is consumptive use of
  surface or groundwater, including upstream processes, excluding rainwater.
  Water withdrawal and scarcity-weighted equivalents are different measures.

## Method

The category mapping and factors live in `environmental_impact.py`. All
categories use a hypothetical cotton construction, selected as knit tee,
knit shirt or woven. The mapping of other categories to these fabrics is a
proxy. The study's garment masses describe mixed-material garments and are
used here only as size proxies for the cotton scenario. Assume 1 kg fiber
per kg fabric and garment mass equal to fabric mass, and approximately 1 kg
water per litre. Add cultivation and textile manufacturing factors, multiply
by reference mass and the displacement rate for gross avoided CO₂e and blue
water consumption. Cut-and-sew, losses, distribution, care, repair and reuse
operations are excluded. The estimate is not a net comparative LCA.

Potential waste diversion is the reference garment mass if the whole item is
kept in use. It represents temporary diversion and is independent of the
new-purchase displacement rate. An image prediction cannot confirm diversion.
Unknown categories return null estimates.

Set `ECOTHREAD_REUSE_DISPLACEMENT` to a number from 0 to 1 to change the
scenario rate. The default is `0.28`. Invalid values raise an error. No
condition prediction is converted into a probability of actual reuse.

Run `python -B -m unittest discover -s backend -p test_environmental_impact.py`
from the project root to check the calculation.
