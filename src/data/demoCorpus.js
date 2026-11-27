// M0 离线演示语料（唯一用途：在还没接入 Ark / Worker 时验证「检索 → 锚点 → 渲染」管线）
// 所有句子都是真实网页上的逐字原文片段，来源 URL 可直接打开核对。
// Worker 上线后此文件只作为 fallback，不再参与正式检索。
// trust 分级规则见 src/data/domains.js。

export const DEMO_SOURCES = [
  {
    id: 's1',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12186783/',
    domain: 'pmc.ncbi.nlm.nih.gov',
    container: 'PubMed Central',
    publisher: 'PubMed Central',
    title: 'Microplastic Pollution in the Marine Environment: Sources, Impacts, and Degradation',
    author: null,
    publish_date: null,
    lang: 'en',
    trust: 'high',
    sentences: [
      'Microplastics are tiny particles derived from plastic, and their high fragmentation poses a significant threat to the marine environment.',
      'In marine environments, MPs mainly enter from external sources, such as plastic waste, debris from land-based activities, tourism, shipping, and atmospheric deposition.',
      'MPs have been reported as a notorious pollutant because of their deleterious impacts on the morphology, physiology, immunology, behavior, reproduction, and heredity of marine organisms.',
      'Microplastic ingestion can cause coral bleaching, necrosis, and zooxanthellae release.',
      'Particles smaller than 500 nm can provoke immune responses, disrupt metabolism, alter gut microbiota, and even impair brain function.',
      'Once ingested, MPs accumulate in fish tissues, as no mechanisms exist to excrete polymeric waste.',
      'It is predicted that oceanic plastic mass will surpass fish biomass by 2050, underscoring the urgent need for mitigation strategies.'
    ]
  },
  {
    id: 's2',
    url: 'https://oceanconservancy.org/newsroom/press-release/2025/11/17/ocean-animals-ingested-plastics-study/',
    domain: 'oceanconservancy.org',
    container: 'Ocean Conservancy',
    publisher: 'Ocean Conservancy',
    title: 'Groundbreaking Research Identifies Lethal Dose of Plastics for Seabirds, Sea Turtles and Marine Mammals',
    author: null,
    publish_date: '2025-11-17',
    lang: 'en',
    trust: 'medium',
    sentences: [
      'The study reveals that, on average, consuming less than three sugar cubes\u2019 worth of plastics for seabirds like Atlantic puffins (which measure approximately 28 centimeters, or 11 inches, in length); just over two baseballs\u2019 worth of plastics for sea turtles like Loggerheads (90 centimeters or 35 inches); and about a soccer ball\u2019s worth of plastics for marine mammals like harbor porpoises (1.5 meters, or 60 inches), has a 90% likelihood of death.',
      'Of seabirds that ate plastic, 92% ate hard plastics, 9% ate soft plastics, 8% ate fishing debris, 6% ate rubber, and 5% ate foams, with many individuals eating multiple plastic types.',
      'The study also found that nearly half of the individual animals who had ingested plastics are red-listed as threatened by the IUCN.',
      'Scientists estimate that more than 11 million metric tons of plastics enter the ocean every year.',
      'Scientists have determined that to successfully address the plastic pollution crisis, we need to reduce plastics production, improve waste collection and recycling, and clean up what does get into the environment.'
    ]
  },
  {
    id: 's3',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12675771/',
    domain: 'pmc.ncbi.nlm.nih.gov',
    container: 'PubMed Central',
    publisher: 'PubMed Central',
    title: 'Global Microplastic Pollution at Levels Harmful to Marine Life',
    author: null,
    publish_date: null,
    lang: 'en',
    trust: 'high',
    sentences: [
      'Microplastics originate from the breakdown of larger plastic debris through thermo-oxidative, hydrolytic, biological, mechanical or photochemical degradation processes.',
      'The majority of land-based plastic litter is retained in coastal environments.',
      'Coastal environments, particularly those adjacent to urban centers and river mouths, are disproportionately affected by plastic pollution.',
      'MPs have been shown to cause physical damage such as intestinal blockage and laceration, physiological stress through the release of additives and adsorbed toxins, and disruption of biological processes including growth, reproduction, and feeding.',
      'Marine biofilms frequently include opportunistic pathogens such as Vibrio spp., reinforcing the role of MPs as vectors for disease transmission across ecosystems.',
      'This study presents a comprehensive meta-analysis of MP densities across all major marine habitats, continents, and climatic zones.'
    ]
  },
  {
    id: 's4',
    url: 'https://literature.wolkersdorfer.info/literature/Plastic%20Resin%20Pellets%20as%20a%20Transport%20Medium%20for%20Toxic%20Chemicals%20in%20the%20Marine%20Environment.pdf',
    domain: 'literature.wolkersdorfer.info',
    container: 'Environmental Science & Technology',
    publisher: 'Environmental Science & Technology',
    title: 'Plastic Resin Pellets as a Transport Medium for Toxic Chemicals in the Marine Environment',
    author: null,
    publish_date: null,
    lang: 'en',
    trust: 'low',
    sentences: [
      'Plastic resin pellets (small granules 0.1-0.5 centimeters in diameter) are widely distributed in the ocean all over the world.',
      'They are sometimes ingested by seabirds and other marine organisms, and their adverse effects on organisms are a concern.',
      'PCBs, DDE, and nonylphenols (NP) were detected in polypropylene (PP) resin pellets collected from four Japanese coasts.',
      'The high accumulation potential suggests that plastic resin pellets serve as both a transport medium and a potential source of toxic chemicals in the marine environment.',
      'Many species of marine organisms (e.g., seabirds) accumulate large numbers of plastic particles in their stomachs.'
    ]
  },
  {
    id: 's5',
    url: 'https://environment.ec.europa.eu/news/threats-marine-ecosystems-plastic-waste-vary-across-worlds-oceans-2026-06-25_en',
    domain: 'environment.ec.europa.eu',
    container: 'European Commission',
    publisher: null,
    title: 'Threats to Marine Ecosystems from Plastic Waste Vary across the World\u2019s Oceans',
    author: null,
    publish_date: '2026-06-25',
    lang: 'en',
    trust: 'high',
    sentences: [
      'Threats to marine ecosystems from plastic waste vary across the world\u2019s oceans.',
      'Projections of future plastic pollution at current levels are driven by a combination of higher biomass, more intense fishing and shipping activity, and buildup of marine debris in the Arctic Ocean.'
    ]
  },
  {
    id: 's6',
    url: 'https://oceanservice.noaa.gov/hazards/marinedebris/plastics-in-the-ocean.html',
    domain: 'oceanservice.noaa.gov',
    container: 'NOAA',
    publisher: 'National Ocean Service',
    title: 'A Guide to Plastic in the Ocean',
    author: null,
    publish_date: '2026-09-23',
    lang: 'en',
    trust: 'high',
    sentences: [
      'While it\u2019s tough to say exactly how much plastic is in the ocean, scientists think about 8 million metric tons of plastic entered the ocean in 2010.',
      'Unlike some other kinds of waste, plastic doesn\u2019t decompose.',
      'That means plastic can stick around indefinitely, wreaking havoc on marine ecosystems.',
      'These fibers, beads, and microplastic fragments can all absorb harmful pollutants like pesticides, dyes, and flame retardants, only to later release them in the ocean.',
      'Some plastics float once they enter the ocean, though not all do.'
    ]
  },
  {
    id: 's7',
    url: 'https://www.unep.org/resources/report/ocean-plastic-waste-and-microplastics',
    domain: 'unep.org',
    container: 'United Nations Environment Programme',
    publisher: 'UNEP',
    title: '海洋塑料废弃物和微塑料: 激发行动和指导政策变化的全球经验教训与研究',
    author: null,
    publish_date: null,
    lang: 'zh',
    trust: 'high',
    sentences: [
      '海洋垃圾和塑料严重威胁所有海洋生物，同时也影响气候。',
      '塑料在海洋垃圾中数量最多、危害最大和最为持久，至少占海洋废物总量的85%。',
      '它们对鲸、海豹、海龟、鸟类和鱼类以及双壳类、浮游生物、蠕虫和珊瑚等无脊椎动物产生致命和亚致命的影响。',
      '其影响包括缠绕、饥饿、溺水、内部组织撕裂、窒息和剥夺氧气和光线、生理压力和毒性伤害。'
    ]
  }
]
