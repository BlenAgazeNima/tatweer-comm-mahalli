export const categories = ['Food & Flavours', 'Craft & Design', 'Scents & Rituals']
export const emirates = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah']

export const products = [
  { id: 'dates', title: 'Chocolate-covered dates', maker: 'Liwa Date House', region: 'Al Dhafra', category: 0, tags: 'liwa festival gift sweets dark chocolate', description: 'Soft dates finished with dark chocolate and a sprinkle of toasted sesame.' },
  { id: 'sadu', title: 'Sadu woven cushion', maker: 'The Loom Room', region: 'Abu Dhabi', category: 1, tags: 'al sadu textile weaving home gift red burgundy', description: 'A cushion inspired by the repeating geometry of Al Sadu weaving.' },
  { id: 'oud', title: 'Oud incense blend', maker: 'Dune & Ember', region: 'Sharjah', category: 2, tags: 'bakhoor perfume fragrance hospitality gift', description: 'A warm incense blend with notes of oud and amber.' },
  { id: 'coffee', title: 'Cardamom coffee blend', maker: 'Oasis Roastery', region: 'Al Ain', category: 0, tags: 'gahwa arabic arabian qahwa cardamom coffee', description: 'A light roast with fragrant cardamom, made for sharing in small cups.' },
  { id: 'basket', title: 'Palm-leaf serving basket', maker: 'Palm & Thread', region: 'Ras Al Khaimah', category: 1, tags: 'khous palm weaving handmade basket', description: 'A woven palm-leaf basket for serving dates or holding everyday essentials.' },
]

export const stories = [
  { title: 'The geometry of Al Sadu', category: 1, text: 'Al Sadu is a weaving tradition with roots in Bedouin life. Its repeating geometric patterns turn practical textiles into a record of a maker’s skill and community. The tradition continues in homes, workshops and public demonstrations across the Emirates.' },
  { title: 'A cup offered in welcome', category: 0, text: 'Arabic coffee, often called gahwa, is part of welcoming guests in Emirati homes. It is commonly offered in small cups, often alongside dates. Sharing a cup creates time to sit, talk and receive a guest.' },
  { title: 'What the date palm gives', category: 1, text: 'The date palm has long provided food and materials for daily life in the UAE. Palm fronds can be woven into baskets and mats, while dates are shared at gatherings and with guests.' },
]

export const sampleDemand = [
  { emirate: 'Abu Dhabi', category: 0, total: 12 },
  { emirate: 'Dubai', category: 1, total: 8 },
  { emirate: 'Sharjah', category: 2, total: 5 },
]

const ignored = new Set('a an and are at by can find for from had i in is looking me of some that the to want was with'.split(' '))

export function searchProducts(query, category) {
  const terms = [...new Set((query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(term => !ignored.has(term)))]
  return products
    .filter(product => category === null || product.category === category)
    .map(product => {
      const termsInProduct = new Set(`${product.title} ${product.maker} ${product.region} ${categories[product.category]} ${product.tags}`.toLowerCase().match(/[\p{L}\p{N}]+/gu))
      return { product, score: terms.filter(term => termsInProduct.has(term)).length }
    })
    .filter(({ score }) => !query.trim() || score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ product }) => product)
}
