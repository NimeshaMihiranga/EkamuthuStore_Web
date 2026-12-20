export const products = [
  {
    id: 'lanka-basmathi-kekulu',
    sku: 'BASMATHI',
    name: 'Ekamuthu Lanka Basmathi Kekulu Rice',
    detail: '5kg · Long-grain raw white rice',
    price: 1800,
    weightKg: 5,
    minimumQuantity: 1,
    quantityUnit: 'bag',
    packingFee: 0,
    image: '/images/rice-basmathi.webp',
  },
  {
    id: 'kurulu-thuda',
    sku: 'KURULU-THUDA',
    name: 'Ekamuthu Traditional Kurulu Thuda Rice',
    detail: '1kg · Min. 3kg · Rs. 150 packing / 3kg',
    price: 520,
    weightKg: 1,
    minimumQuantity: 3,
    quantityUnit: 'kg',
    packingFee: 150,
    image: '/images/rice-kurulu-thuda.webp',
  },
  {
    id: 'kalu-hineti',
    sku: 'KALU-HINETI',
    name: 'Ekamuthu Traditional Kalu Hineti Rice',
    detail: '1kg · Min. 3kg · Rs. 150 packing / 3kg',
    price: 520,
    weightKg: 1,
    minimumQuantity: 3,
    quantityUnit: 'kg',
    packingFee: 150,
    image: '/images/rice-kalu-hineti.webp',
  },
  {
    id: 'suwandel',
    sku: 'SUWANDEL',
    name: 'Ekamuthu Traditional Suwandel Rice',
    detail: '1kg · Min. 3kg · Rs. 150 packing / 3kg',
    price: 590,
    weightKg: 1,
    minimumQuantity: 3,
    quantityUnit: 'kg',
    packingFee: 150,
    image: '/images/rice-suwandel.webp',
  },
]

export function findProduct(id) {
  return products.find((product) => product.id === id)
}

export function calculatePackingFee(product, quantity) {
  if (!product.packingFee) return 0
  return Math.ceil(quantity / 3) * product.packingFee
}
