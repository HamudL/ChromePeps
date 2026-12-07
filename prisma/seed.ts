import { PrismaClient, Role } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";
import {
  JANOSHIK_BODY,
  TFA_VS_FA_BODY,
  ESI_MS_BODY,
  GLP1_FAMILIE_BODY,
  BPC157_BODY,
  NAD_BODY,
  COLD_CHAIN_BODY,
  EU_ZOLL_BODY,
  STABILITAET_BODY,
} from "./seed-wissen-bodies";

// Prisma 7: Client braucht einen Driver-Adapter (siehe src/lib/db.ts).
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  console.log("Seeding database...");

  // ---- Admin User ----
  const adminPassword = await hash("Admin123!", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@chromepeps.com" },
    update: {},
    create: {
      email: "admin@chromepeps.com",
      name: "Admin",
      passwordHash: adminPassword,
      role: Role.ADMIN,
      emailVerified: new Date(),
    },
  });
  console.log(`Admin user: ${admin.email}`);

  // ---- Categories ----
  const [
    catWeightLoss,
    catRecovery,
    catAntiAging,
    catGrowthHormone,
    catLongevity,
    catCognitive,
    catSexualHealth,
  ] = await Promise.all([
    prisma.category.upsert({
      where: { slug: "weight-loss" },
      update: { name: "Metabolic Research", description: "GLP-1- und GIP-Rezeptor-Agonisten als Referenzmaterial für die In-vitro-Forschung zu Inkretin-Signaltransduktion.", sortOrder: 1 },
      create: {
        name: "Metabolic Research",
        slug: "weight-loss",
        description: "GLP-1- und GIP-Rezeptor-Agonisten als Referenzmaterial für die In-vitro-Forschung zu Inkretin-Signaltransduktion.",
        sortOrder: 1,
      },
    }),
    prisma.category.upsert({
      where: { slug: "recovery" },
      update: { name: "Regenerative Research", description: "Peptide für die In-vitro-Forschung zu Geweberreparatur- und Angiogenese-Signalwegen. Datenlage überwiegend präklinisch.", sortOrder: 2 },
      create: {
        name: "Regenerative Research",
        slug: "recovery",
        description: "Peptide für die In-vitro-Forschung zu Geweberreparatur- und Angiogenese-Signalwegen. Datenlage überwiegend präklinisch.",
        sortOrder: 2,
      },
    }),
    prisma.category.upsert({
      where: { slug: "anti-aging" },
      update: { name: "Cellular Aging Research", description: "Kupferpeptide und Tripeptid-Komplexe für die In-vitro-Forschung zu Kollagen-Synthese und Matrix-Modulation.", sortOrder: 3 },
      create: {
        name: "Cellular Aging Research",
        slug: "anti-aging",
        description: "Kupferpeptide und Tripeptid-Komplexe für die In-vitro-Forschung zu Kollagen-Synthese und Matrix-Modulation.",
        sortOrder: 3,
      },
    }),
    prisma.category.upsert({
      where: { slug: "growth-hormone" },
      update: { name: "GH Secretagogue Research", description: "GHRH-Analoga und GH-Secretagoga für die In-vitro-Forschung zur Wachstumshormon-Achse. Substanzklasse auf der WADA-Verbotsliste.", sortOrder: 4 },
      create: {
        name: "GH Secretagogue Research",
        slug: "growth-hormone",
        description: "GHRH-Analoga und GH-Secretagoga für die In-vitro-Forschung zur Wachstumshormon-Achse. Substanzklasse auf der WADA-Verbotsliste.",
        sortOrder: 4,
      },
    }),
    prisma.category.upsert({
      where: { slug: "longevity" },
      update: { name: "NAD+ & Longevity Research", description: "Coenzyme und Metabolite für die In-vitro-Forschung zu zellulärer Energieproduktion und mitochondrialer Funktion.", sortOrder: 5 },
      create: {
        name: "NAD+ & Longevity Research",
        slug: "longevity",
        description: "Coenzyme und Metabolite für die In-vitro-Forschung zu zellulärer Energieproduktion und mitochondrialer Funktion.",
        sortOrder: 5,
      },
    }),
    prisma.category.upsert({
      where: { slug: "cognitive" },
      update: { name: "Neuropeptide Research", description: "Neuropeptide für die In-vitro-Forschung zu Neurotransmitter-Modulation und neuronaler Plastizität.", sortOrder: 6 },
      create: {
        name: "Neuropeptide Research",
        slug: "cognitive",
        description: "Neuropeptide für die In-vitro-Forschung zu Neurotransmitter-Modulation und neuronaler Plastizität.",
        sortOrder: 6,
      },
    }),
    prisma.category.upsert({
      where: { slug: "sexual-health" },
      update: { name: "Neuroendocrine Research", description: "Melanocortin-Rezeptor-Agonisten für die In-vitro-Forschung zu MC4R- und MC3R-Signaltransduktion.", sortOrder: 7 },
      create: {
        name: "Neuroendocrine Research",
        slug: "sexual-health",
        description: "Melanocortin-Rezeptor-Agonisten für die In-vitro-Forschung zu MC4R- und MC3R-Signaltransduktion.",
        sortOrder: 7,
      },
    }),
  ]);

  console.log("Categories seeded: 7");

  // ---- Cleanup old sample data before creating new products ----
  // Delete old sample product first (cascade removes its variants/images)
  const oldProduct = await prisma.product.findUnique({ where: { slug: "bpc-157-5mg" } });
  if (oldProduct) {
    await prisma.productVariant.deleteMany({ where: { productId: oldProduct.id } });
    await prisma.productImage.deleteMany({ where: { productId: oldProduct.id } });
    await prisma.product.delete({ where: { slug: "bpc-157-5mg" } });
    console.log("Removed old sample product: bpc-157-5mg");
  }

  // Remove old categories that are no longer used (safe now — no products reference them)
  for (const oldSlug of ["growth-hormone-peptides", "metabolic-peptides", "research-blends", "cosmetic-peptides"]) {
    await prisma.category.deleteMany({ where: { slug: oldSlug } }).catch(() => {});
  }

  // ---- Products ----

  // Helper: upsert product + variants
  async function seedProduct(data: {
    slug: string;
    name: string;
    description: string;
    shortDesc: string;
    sku: string;
    priceInCents: number;
    compareAtPriceInCents?: number;
    categoryId: string;
    stock: number;
    purity?: string;
    molecularWeight?: string;
    sequence?: string;
    casNumber?: string;
    storageTemp?: string;
    form?: string;
    weight: string;
    variants?: { name: string; sku: string; priceInCents: number; stock: number }[];
  }) {
    const { variants, ...productData } = data;

    // Find existing product by slug OR sku (slug may have changed via admin)
    const existing = await prisma.product.findFirst({
      where: { OR: [{ slug: data.slug }, { sku: data.sku }] },
    });

    let product;
    if (existing) {
      product = await prisma.product.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          shortDesc: data.shortDesc,
          priceInCents: data.priceInCents,
          compareAtPriceInCents: data.compareAtPriceInCents,
          categoryId: data.categoryId,
          stock: data.stock,
          isActive: true,
        },
      });
    } else {
      product = await prisma.product.create({
        data: {
          ...productData,
          isActive: true,
        },
      });
    }

    if (variants) {
      for (const v of variants) {
        await prisma.productVariant.upsert({
          where: { sku: v.sku },
          update: { priceInCents: v.priceInCents, stock: v.stock, isActive: true },
          create: { productId: product.id, ...v, isActive: true },
        });
      }
    }

    return product;
  }

  // 1. Tirzepatide (Weight Loss) — 4 variants
  await seedProduct({
    slug: "tirzepatide",
    name: "Tirzepatide",
    description: "Tirzepatide ist ein synthetisches Peptid aus 39 Aminosäuren und wird in der biochemischen Charakterisierung als dualer Ko-Agonist am GIP- und am GLP-1-Rezeptor beschrieben. Die Sequenz trägt zwei Aib-Reste sowie eine C20-Fettdisäure mit γGlu-Linker, was die Bindung an Serumalbumin und damit die Plasmahalbwertszeit erheblich verlängert. Klinische Daten zur Substanz stammen aus den SURPASS- und SURMOUNT-Studien. In der Forschung wird Tirzepatide für vergleichende Untersuchungen der Inkretin-Signaltransduktion und für Rezeptor-Crosstalk-Assays eingesetzt. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Dualer GIP/GLP-1-Rezeptor-Agonist (39 AS) als Referenzmaterial für die In-vitro-Forschung.",
    sku: "CP-TIRZ-10MG",
    priceInCents: 3999,
    categoryId: catWeightLoss.id,
    stock: 100,
    purity: ">98%",
    molecularWeight: "4813.45 g/mol",
    casNumber: "2023788-19-2",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
    variants: [
      { name: "10mg", sku: "CP-TIRZ-10MG-V", priceInCents: 3999, stock: 100 },
      { name: "15mg", sku: "CP-TIRZ-15MG", priceInCents: 5499, stock: 100 },
      { name: "30mg", sku: "CP-TIRZ-30MG", priceInCents: 7999, stock: 100 },
      { name: "60mg", sku: "CP-TIRZ-60MG", priceInCents: 12999, stock: 80 },
    ],
  });

  // 2. Semaglutide (Weight Loss) — 3 variants
  await seedProduct({
    slug: "semaglutide",
    name: "Semaglutide",
    description: "Semaglutide ist ein acylierter, langwirksamer Analog des humanen GLP-1 mit 31 Aminosäuren. Eine C18-Fettdisäure am Lysin-Rest bewirkt starke Albuminbindung, schützt vor DPP-IV-Abbau und ergibt in der pharmakokinetischen Charakterisierung eine Plasmahalbwertszeit von rund sieben Tagen. Die Substanz ist ein selektiver GLP-1-Rezeptor-Agonist und wird in der Forschung für Studien zur Glukosehomöostase, GLP-1R-Internalisierung und vergleichenden Inkretin-Signaltransduktion eingesetzt. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "GLP-1-Rezeptor-Agonist (31 AS, C18-acyliert) als Referenzmaterial für die In-vitro-Forschung.",
    sku: "CP-SEMA-5MG",
    priceInCents: 2999,
    categoryId: catWeightLoss.id,
    stock: 120,
    purity: ">98%",
    molecularWeight: "4113.58 g/mol",
    casNumber: "910463-68-2",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "5mg",
    variants: [
      { name: "5mg", sku: "CP-SEMA-5MG-V", priceInCents: 2999, stock: 120 },
      { name: "10mg", sku: "CP-SEMA-10MG", priceInCents: 4499, stock: 100 },
      { name: "20mg", sku: "CP-SEMA-20MG", priceInCents: 7999, stock: 80 },
    ],
  });

  // 3. Retatrutide (Weight Loss) — 3 variants
  await seedProduct({
    slug: "retatrutide",
    name: "Retatrutide",
    description: "Retatrutide (LY3437943) ist ein synthetisches Peptid auf GIP-Basis, das in der biochemischen Charakterisierung als Tri-Agonist an GIP-, GLP-1- und Glukagon-Rezeptor (GCGR) beschrieben wird. Eine Fettdisäure-Acylierung bewirkt Albuminbindung und eine verlängerte Plasmahalbwertszeit. Die Substanz befindet sich Stand 2025/2026 in klinischen Phase-3-Studien (TRIUMPH-Programm) und ist bislang in keiner Region als Arzneimittel zugelassen. Für die In-vitro-Forschung wird Retatrutide eingesetzt, um den Beitrag der einzelnen Inkretin- und Glukagon-Achsen vergleichend zu Mono- und Dual-Agonisten zu untersuchen. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Triple-Agonist an GIP-, GLP-1- und Glukagon-Rezeptor (investigational) als In-vitro-Referenzmaterial.",
    sku: "CP-RETA-10MG",
    priceInCents: 6499,
    categoryId: catWeightLoss.id,
    stock: 80,
    purity: ">97%",
    casNumber: "2381089-83-2",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
    variants: [
      { name: "10mg", sku: "CP-RETA-10MG-V", priceInCents: 6499, stock: 80 },
      { name: "20mg", sku: "CP-RETA-20MG", priceInCents: 9499, stock: 80 },
      { name: "30mg", sku: "CP-RETA-30MG", priceInCents: 12999, stock: 60 },
    ],
  });

  // 4. BPC-157 (Recovery)
  await seedProduct({
    slug: "bpc-157",
    name: "BPC-157",
    description: "BPC-157 (Body Protection Compound-157) ist ein synthetisches Pentadecapeptid mit 15 Aminosäuren, Sequenz GEPPPGKPADDAGLV, abgeleitet aus einem im humanen Magensaft beschriebenen Vorläuferprotein. Die verfügbaren Daten zur Substanz stammen überwiegend aus Zellkultur- und Nagetiermodellen; ein Großteil der Primärliteratur kommt aus der Arbeitsgruppe um P. Sikiric (Universität Zagreb). Untersuchte Signalwege umfassen VEGFR2/Akt/eNOS, das Stickoxidsystem sowie FAK-Paxillin-vermittelte Zellmigration. Belastbare humane Wirksamkeitsdaten liegen nicht vor, und BPC-157 ist in keiner Region als Arzneimittel zugelassen. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Pentadecapeptid (15 AS) für die präklinische In-vitro-Forschung zu Geweberreparatur-Signalwegen.",
    sku: "CP-BPC157-10MG",
    priceInCents: 4499,
    categoryId: catRecovery.id,
    stock: 150,
    purity: ">99%",
    molecularWeight: "1419.53 g/mol",
    sequence: "Gly-Glu-Pro-Pro-Pro-Gly-Lys-Pro-Ala-Asp-Asp-Ala-Gly-Leu-Val",
    casNumber: "137525-51-0",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
  });

  // 5. BPC-157/TB-500 Blend (Recovery)
  await seedProduct({
    slug: "bpc-157-tb-500-blend",
    name: "BPC-157/TB-500 Blend",
    description: "Vorgemischtes Vial mit BPC-157 (10 mg) und TB-500 (10 mg) im 1:1-Verhältnis für reproduzierbare Ko-Inkubations-Versuche. Zur spezifischen Kombination beider Peptide liegen keine peer-reviewten Studien vor; vorhandene Daten stammen jeweils aus den Einzelsubstanz-Modellen (BPC-157 vor allem aus Nagetier- und Zellkulturstudien, TB-500/Thymosin β4 aus Zellmigrations- und Wundheilungsmodellen sowie aus humanen Phase-2-Studien zu ophthalmologischen Indikationen). Aussagen zu synergistischen Effekten der Kombination sind nach derzeitigem Stand hypothetisch. Beide Komponenten sind in keiner Region als Arzneimittel zugelassen; TB-500 bzw. Thymosin β4 steht auf der WADA-Verbotsliste (S2). Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Vorgemischtes Vial mit BPC-157 und TB-500 (je 10 mg) für die In-vitro-Forschung. Keine Kombinationsstudien publiziert.",
    sku: "CP-BPCTB-10-10MG",
    priceInCents: 9499,
    categoryId: catRecovery.id,
    stock: 80,
    purity: ">98%",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10+10mg",
  });

  // 6. TB-500 (Recovery)
  await seedProduct({
    slug: "tb-500",
    name: "TB-500",
    description: "TB-500 wird im Handel als aktives Fragment von Thymosin β4 vermarktet; ein Großteil der publizierten Forschung verwendet das vollständige Tβ4-Molekül (43 Aminosäuren, Molekulargewicht 4963 Da). Tβ4 ist das wichtigste intrazelluläre G-Aktin-sequestrierende Peptid und reguliert über das LKKTETQ-Motiv den monomeren Aktinpool. Beschriebene Effekte umfassen gerichtete Zellmigration, Endothelmigration und Angiogenese sowie ILK/Akt-Signalisierung in kardialen Modellen. Humane Phase-2-Daten liegen für Tβ4 in ophthalmologischen Indikationen vor (RegeneRx, NCT00598871); die Substanz ist in keiner Region als Arzneimittel zugelassen und steht auf der WADA-Verbotsliste (S2). Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Thymosin-β4-bezogenes Peptid für die In-vitro-Forschung zu Aktindynamik, Zellmigration und Angiogenese. WADA-verboten.",
    sku: "CP-TB500-10MG",
    priceInCents: 5999,
    categoryId: catRecovery.id,
    stock: 100,
    purity: ">98%",
    molecularWeight: "4963.44 g/mol",
    casNumber: "77591-33-4",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
  });

  // 7. GHK-Cu (Anti-Aging) — 2 variants
  await seedProduct({
    slug: "ghk-cu",
    name: "GHK-Cu",
    description: "GHK-Cu ist der Komplex aus dem endogenen Tripeptid Glycyl-L-Histidyl-L-Lysin und Kupfer(II). Das Peptid bindet Cu²⁺ mit hoher Affinität und wirkt als Kupfer-Shuttle in zellulären Modellen. Beschriebene in-vitro-Effekte umfassen Modulation der Fibroblasten-Synthese extrazellulärer Matrix (Kollagen, Elastin, Glykosaminoglykane), Verschiebung des Verhältnisses von MMP-2 zu TIMP-1 und TIMP-2 sowie antioxidative Eigenschaften. GHK-Cu ist als Kosmetik-Inhaltsstoff (INCI: Copper Tripeptide-1) in topischen Formulierungen etabliert; als Arzneimittel ist die Substanz nicht zugelassen, und systemische Humandaten sind begrenzt. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Kupfer-Tripeptid-Komplex (GHK:Cu²⁺) für die In-vitro-Forschung zu Kollagen- und Matrix-Modulation.",
    sku: "CP-GHKCU-50MG",
    priceInCents: 3499,
    categoryId: catAntiAging.id,
    stock: 120,
    purity: ">98%",
    molecularWeight: "403.93 g/mol",
    casNumber: "49557-75-7",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "50mg",
    variants: [
      { name: "50mg", sku: "CP-GHKCU-50MG-V", priceInCents: 3499, stock: 120 },
      { name: "100mg", sku: "CP-GHKCU-100MG", priceInCents: 4999, stock: 80 },
    ],
  });

  // 8. CJC-1295/Ipamorelin Blend (Growth Hormone)
  await seedProduct({
    slug: "cjc-1295-ipamorelin-blend",
    name: "CJC-1295/Ipamorelin Blend",
    description: "Vorgemischtes Vial mit CJC-1295 mit DAC-Modifikation (5 mg) und Ipamorelin (5 mg). CJC-1295 ist ein GHRH-Analog mit Maleimid-Lysin-Linker, der kovalent an Serumalbumin (Cys-34) bindet und so die Plasmahalbwertszeit auf etwa sechs bis acht Tage verlängert. Ipamorelin ist ein selektiver Agonist am Ghrelin-Rezeptor (GHS-R1a) ohne nennenswerten Effekt auf ACTH oder Cortisol. Beide Peptide adressieren in vivo unterschiedliche Rezeptoren der GH-Achse; das Synergie-Prinzip von GHRH-Analoga mit GH-Secretagoga ist klassengestützt beschrieben (Bowers et al., JCEM 1990). Zur spezifischen Kombination CJC-1295 und Ipamorelin liegen jedoch keine peer-reviewten Humanstudien vor. Beide Komponenten sind in keiner Region als Arzneimittel zugelassen und stehen auf der WADA-Verbotsliste (S2). Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Vorgemischtes Vial mit CJC-1295 (DAC) und Ipamorelin (je 5 mg) für die In-vitro-Forschung zur GH-Achse. WADA-verboten.",
    sku: "CP-CJCIPA-5-5MG",
    priceInCents: 5999,
    categoryId: catGrowthHormone.id,
    stock: 100,
    purity: ">97%",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "5+5mg",
  });

  // 9. NAD+ (Longevity)
  await seedProduct({
    slug: "nad-plus",
    name: "NAD+",
    description: "NAD+ (Nicotinamid-Adenin-Dinukleotid) ist ein essentielles Redox-Coenzym in Glykolyse, Citratzyklus und oxidativer Phosphorylierung. Als verbrauchtes Substrat versorgt es Sirtuine (SIRT1 bis SIRT7), PARPs sowie CD38; intrazellulär wird NAD+ vor allem über den Salvage-Pathway (Nicotinamid zu NMN zu NAD+) regeneriert. In der Forschung wird NAD+ unter anderem in Sirtuin-Aktivitäts-Assays, PARP-Studien zur DNA-Reparatur und in Modellen mitochondrialer Funktion eingesetzt. NAD+ selbst ist schlecht zellgängig; in der humanen Anwendung werden meist die Präkursoren NR und NMN untersucht. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Redox-Coenzym (Sirtuin- und PARP-Substrat, 663 Da) für die In-vitro-Forschung. Lichtempfindlich, kühl lagern.",
    sku: "CP-NAD-500MG",
    priceInCents: 6499,
    categoryId: catLongevity.id,
    stock: 80,
    purity: ">99%",
    molecularWeight: "663.43 g/mol",
    casNumber: "53-84-9",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "500mg",
  });

  // 10. Tesamorelin (Growth Hormone)
  await seedProduct({
    slug: "tesamorelin",
    name: "Tesamorelin",
    description: "Tesamorelin ist ein synthetisches Analog des humanen Wachstumshormon-Releasing-Hormons (GHRH 1-44) mit einer trans-3-Hexenoyl-Modifikation am N-Terminus, die das Peptid gegen proteolytischen Abbau stabilisiert. Die Substanz bindet den hypophysären GHRH-Rezeptor und stimuliert die pulsatile GH-Sekretion. Tesamorelin ist in den USA seit November 2010 als Egrifta zur Behandlung HIV-assoziierter Lipodystrophie zugelassen (Pivotalstudien Falutz et al., NEJM 2007). Weitere klinische Daten liegen unter anderem zu NAFLD bei HIV vor (Stanley et al., Lancet HIV 2019). Das Peptid steht auf der WADA-Verbotsliste (S2.2.4). Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Stabilisiertes GHRH(1-44)-Analog (Egrifta-Wirkstoff, FDA-zugelassen) als In-vitro-Referenzmaterial. WADA-verboten.",
    sku: "CP-TESA-10MG",
    priceInCents: 8999,
    categoryId: catGrowthHormone.id,
    stock: 60,
    purity: ">97%",
    molecularWeight: "5135.83 g/mol",
    casNumber: "218949-48-5",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
  });

  // 11. Selank (Cognitive)
  await seedProduct({
    slug: "selank",
    name: "Selank",
    description: "Selank ist ein synthetisches Heptapeptid (Sequenz Thr-Lys-Pro-Arg-Pro-Gly-Pro), entwickelt am Zakusov-Institut für Pharmakologie als metabolisch stabilisiertes Analog des endogenen Tetrapeptids Tuftsin. In der präklinischen Literatur werden GABAerge Modulation, Hemmung des Enkephalin-Abbaus und Effekte auf hippocampale BDNF-Expression beschrieben. Selank ist in Russland als intranasales Anxiolytikum registriert; durch FDA oder EMA ist die Substanz nicht zugelassen, und westliche klinische Daten sind begrenzt. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Tuftsin-Analog (Heptapeptid) für die In-vitro-Forschung zu GABA- und BDNF-Signalwegen.",
    sku: "CP-SELANK-10MG",
    priceInCents: 2499,
    categoryId: catCognitive.id,
    stock: 120,
    purity: ">98%",
    casNumber: "129954-34-3",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
  });

  // 12. PT-141 / Bremelanotide (Sexual Health)
  await seedProduct({
    slug: "pt-141",
    name: "PT-141",
    description: "PT-141 (Bremelanotide) ist ein zyklisches Heptapeptid und nicht-selektiver Melanocortin-Rezeptor-Agonist mit primärer Aktivität an MC4R und MC3R; strukturell ein α-MSH-Analog. Die Substanz ist in den USA seit Juni 2019 als Vyleesi zur Behandlung der Hypoactive Sexual Desire Disorder bei prämenopausalen Frauen zugelassen (Phase-3-Studien RECONNECT, Kingsberg et al., Obstet Gynecol 2019). Eine EMA-Zulassung liegt nicht vor. Off-target-Aktivität an MC1R erklärt Nebenwirkungen wie transienten Blutdruckanstieg und fokale Hyperpigmentierung. In der Forschung wird PT-141 für Studien zu Melanocortin-Signalwegen und zentralnervöser Regulation eingesetzt. Lieferung ausschließlich als Referenzmaterial für die In-vitro-Forschung; nicht zur Anwendung am Menschen oder Tier bestimmt.",
    shortDesc: "Zyklisches Heptapeptid und Melanocortin-Rezeptor-Agonist (MC4R, MC3R) für die In-vitro-Forschung.",
    sku: "CP-PT141-10MG",
    priceInCents: 2499,
    categoryId: catSexualHealth.id,
    stock: 100,
    purity: ">98%",
    molecularWeight: "1025.18 g/mol",
    casNumber: "189691-06-3",
    storageTemp: "-20\u00B0C",
    form: "Lyophilized Powder",
    weight: "10mg",
  });

  console.log("All 12 products (24 variants) seeded successfully.");

  // ---- Certificates of Analysis (COA) ----
  console.log("Seeding certificates of analysis...");

  const coaData: {
    productSlug: string;
    entries: { batch: string; url: string; date: string }[];
  }[] = [
    {
      productSlug: "semaglutide",
      entries: [
        { batch: "CS-se5-0116", url: "https://janoshik.com/tests/101805-Semaglutide_5mg_Cocer_Peptides_6QZK8LJRVPDF", date: "2025-01-16" },
        { batch: "CS-se101128", url: "https://janoshik.com/tests/92127-Semaglutide_10mg_Cocer_Peptides_6A7PDZU8BG5L", date: "2024-11-28" },
        { batch: "CS-se201128", url: "https://janoshik.com/tests/92284-Semaglutide_20mg_Cocer_Peptides_NQL69HFVVKED", date: "2024-11-28" },
      ],
    },
    {
      productSlug: "tirzepatide",
      entries: [
        { batch: "CS-ze10-0202", url: "https://janoshik.com/tests/106724-Tirzepatide_10mg_Cocer_Peptides_AI69BGJAFHV", date: "2025-02-02" },
        { batch: "CS-ze15-0202", url: "https://janoshik.com/tests/106719-Tirzepatide_15mg_Cocer_Peptides_C6DE4USZPP53", date: "2025-02-02" },
        { batch: "CS-ze30-0228", url: "https://verify.janoshik.com/tests/121438-Tirzepatide_30mg_Cocer_Peptides", date: "2025-02-28" },
        { batch: "CS-ze60-0316", url: "https://janoshik.com/tests/125341-tir60mg_Cocer_Peptides_SFUFPRYNMW6F", date: "2025-03-16" },
      ],
    },
    {
      productSlug: "retatrutide",
      entries: [
        { batch: "CS-re10-0322", url: "https://janoshik.com/tests/137638-reta10mg_Cocer_Peptides_MSARBWF3J3P9", date: "2025-03-22" },
        { batch: "CS-re15-0112", url: "https://janoshik.com/tests/102084-Retatrutide_15mg_Cocer_Peptides_FCVY4GUQIZXD", date: "2025-01-12" },
        { batch: "CS-re20-0327", url: "https://janoshik.com/tests/133963-Retatrutide_20_mg_Metabolotide_8SZJNDUUIWT7", date: "2025-03-27" },
      ],
    },
    {
      productSlug: "bpc-157",
      entries: [
        { batch: "CS-bpc-0128", url: "https://janoshik.com/tests/105645-BPC157_10mg_Cocer_Peptides_FCY4UX1U1L4B", date: "2025-01-28" },
      ],
    },
    {
      productSlug: "tb-500",
      entries: [
        { batch: "CS-tb-0128", url: "https://janoshik.com/tests/85178-TB500_10mg_Cocer_Peptides", date: "2025-01-28" },
      ],
    },
    {
      productSlug: "ghk-cu",
      entries: [
        { batch: "CS-gu50-0309", url: "https://janoshik.com/tests/122571-ghkcu_50mg_Cocer_Peptides_F8MIBZFZW3YP", date: "2025-03-09" },
      ],
    },
    {
      productSlug: "selank",
      entries: [
        { batch: "CS-sel10-0322", url: "https://janoshik.com/tests/137736-selank_10mg_Cocer_Peptides_WVB2B8KBLJ3W", date: "2025-03-22" },
      ],
    },
    {
      productSlug: "pt-141",
      entries: [
        { batch: "CS-pt10-0316", url: "https://janoshik.com/tests/125489-pt141_10mg_Cocer_Peptides_FRRU1LP7L55M", date: "2025-03-16" },
      ],
    },
    {
      productSlug: "nad-plus",
      entries: [
        { batch: "CS-na500-0228", url: "https://janoshik.com/tests/121796-NAD_500mg_Cocer_Peptides", date: "2025-02-28" },
      ],
    },
    {
      productSlug: "tesamorelin",
      entries: [
        { batch: "CS-tes-0128", url: "https://janoshik.com/tests/105708-Tesamorelin_Cocer_Peptides", date: "2025-01-28" },
      ],
    },
  ];

  for (const { productSlug, entries } of coaData) {
    const product = await prisma.product.findFirst({
      where: { slug: productSlug },
    });
    if (!product) {
      console.log(`  Skipping COA for "${productSlug}" — product not found.`);
      continue;
    }

    for (const entry of entries) {
      const existing = await prisma.certificateOfAnalysis.findFirst({
        where: { productId: product.id, batchNumber: entry.batch },
      });

      if (existing) {
        await prisma.certificateOfAnalysis.update({
          where: { id: existing.id },
          data: {
            reportUrl: entry.url,
            testDate: new Date(entry.date),
          },
        });
      } else {
        await prisma.certificateOfAnalysis.create({
          data: {
            productId: product.id,
            batchNumber: entry.batch,
            testDate: new Date(entry.date),
            testMethod: "HPLC",
            laboratory: "Janoshik",
            reportUrl: entry.url,
            isPublished: true,
          },
        });
      }
    }
    console.log(`  COAs for "${product.name}" seeded (${entries.length} entries).`);
  }

  console.log("Certificates of analysis seeded.");

  // ============================================================
  // CONTENT (BLOG / FAQ / GLOSSAR)
  // ============================================================
  await seedWissen();

  console.log("Seeding complete.");
}

/**
 * Seedet die Inhalte für /wissen — 5 BlogCategories, 3 BlogPosts,
 * 3 FAQCategories mit 15 FAQItems und 15 GlossarTerme.
 *
 * Idempotent via upsert. Slugs sind die natürlichen Keys.
 */
export async function seedWissen() {
  console.log("Seeding wissen (blog/faq/glossar)...");

  // -------- Blog Categories --------
  const blogCategoryDefs = [
    {
      slug: "methodik",
      name: "Methodik",
      description: "Analytik, HPLC, MS, Methodenentwicklung",
      sortOrder: 1,
    },
    {
      slug: "wirkstoffklassen",
      name: "Wirkstoffklassen",
      description: "GLP-1, regenerative Peptide, NAD+ etc.",
      sortOrder: 2,
    },
    {
      slug: "lab-practice",
      name: "Lab Practice",
      description: "SOPs, Lyophilisat-Handling, Stabilität",
      sortOrder: 3,
    },
    {
      slug: "regulatorisches",
      name: "Regulatorisches",
      description: "AMG, BtMG, EU-Recht für Forschungspeptide",
      sortOrder: 4,
    },
    {
      slug: "forschung",
      name: "Forschung",
      description: "Studien-Reviews, präklinische Evidenzlage",
      sortOrder: 5,
    },
  ];

  const blogCategoriesBySlug: Record<string, { id: string }> = {};
  for (const def of blogCategoryDefs) {
    const cat = await prisma.blogCategory.upsert({
      where: { slug: def.slug },
      update: {
        name: def.name,
        description: def.description,
        sortOrder: def.sortOrder,
      },
      create: def,
    });
    blogCategoriesBySlug[def.slug] = { id: cat.id };
  }
  console.log(`  ${blogCategoryDefs.length} blog categories upserted.`);

  // -------- Authors --------
  const authorDefs = [
    {
      slug: "dr-m-reichert",
      name: "Dr. M. Reichert",
      title: "Analytische Chemie",
      bio: "Analytische Chemikerin, Promotion in HPLC-Methodenentwicklung für peptidische Wirkstoffe. Verantwortet bei ChromePeps die Schnittstelle zur externen QS und schreibt vorrangig zu Methodik-Themen.",
      orcid: "0000-0002-1942-8013",
    },
    {
      slug: "l-brandt",
      name: "L. Brandt",
      title: "Lab Manager",
      bio: "Lab Manager mit über zehn Jahren Erfahrung in Peptid-Handling und Stabilitätsstudien. Schreibt zu Lab-Practice-Themen mit Fokus auf reproduzierbare SOPs.",
      orcid: null,
    },
    {
      slug: "ra-s-eichhorn",
      name: "RA S. Eichhorn",
      title: "Rechtsanwalt, Pharmarecht",
      bio: "Externer Berater für Pharmarecht und Compliance. Schwerpunkt: Forschungssubstanzen, In-vitro-Vermarktung und EU-Zollthemen.",
      orcid: null,
    },
    {
      slug: "dr-h-walter",
      name: "Dr. H. Walter",
      title: "Biochemie / Peptid-Pharmakologie",
      bio: "Promovierter Biochemiker mit Schwerpunkt auf Inkretin-Signaltransduktion und peptidischen Wachstumsfaktoren. Autor der Wirkstoffklassen-Reihe.",
      orcid: "0000-0001-7325-9148",
    },
    {
      slug: "j-falk",
      name: "J. Falk",
      title: "Quality Assurance",
      bio: "Verantwortet die QC-Schnittstelle zu Janoshik Analytical und betreut die Stabilitätsdatenbank. Schreibt Lab-Practice- und Forschungs-Pillar-Beiträge.",
      orcid: null,
    },
  ];

  const authorsBySlug: Record<string, { id: string }> = {};
  for (const def of authorDefs) {
    const a = await prisma.author.upsert({
      where: { slug: def.slug },
      update: {
        name: def.name,
        title: def.title,
        bio: def.bio,
        orcid: def.orcid,
      },
      create: def,
    });
    authorsBySlug[def.slug] = { id: a.id };
  }
  console.log(`  ${authorDefs.length} authors upserted.`);

  // -------- Blog Posts --------
  const blogPosts = [
    {
      slug: "hplc-reinheitsanalyse",
      title: "HPLC-Reinheitsanalyse: wie wir Peptide auf 98 %+ testen",
      titleEmphasis: "wie wir Peptide",
      excerpt:
        "Methodische Aufschlüsselung unserer Reinheits-Pipeline: von der Probenvorbereitung über die Säulenwahl bis zur Auswertung des Chromatogramms. Mit Daten aus 30 aktuellen Chargen.",
      contentMdx: HPLC_BODY,
      readingMinutes: 12,
      authorSlug: "dr-m-reichert",
      categorySlug: "methodik",
      tags: ["HPLC", "Reinheit", "Janoshik"],
      relatedGlossarSlugs: ["hplc", "reinheit", "chromatogramm"],
      featuredBatchProductSlug: "tirzepatide",
      seoTitle: "HPLC-Reinheitsanalyse von Forschungspeptiden | ChromePeps",
      seoDescription:
        "Wie wir Forschungspeptide per HPLC auf ≥ 98 % Reinheit testen: Probenvorbereitung, C18-Säule, TFA-Gradient, Auswertung. Mit aggregierten Daten aus 30 Chargen.",
      publishedAt: new Date("2026-04-28T08:00:00Z"),
    },
    {
      slug: "lyophilisat-rekonstitution",
      title: "Lyophilisat-Rekonstitution: Lösungsmittel, Temperatur, Vortex",
      titleEmphasis: "Lösungsmittel, Temperatur, Vortex",
      excerpt:
        "Praxisleitfaden für die Rekonstitution lyophilisierter Forschungspeptide. Mit Tabelle empfohlener Verdünnungen für die häufigsten 8 Verbindungen.",
      contentMdx: LYO_BODY,
      readingMinutes: 9,
      authorSlug: "l-brandt",
      categorySlug: "lab-practice",
      tags: ["Lyophilisat", "Rekonstitution", "Lagerung"],
      relatedGlossarSlugs: [
        "lyophilisat",
        "bacteriostatic-water",
        "acetat-salz",
      ],
      featuredBatchProductSlug: null,
      seoTitle: "Lyophilisat richtig rekonstituieren: Praxisleitfaden",
      seoDescription:
        "Schritt-für-Schritt-Anleitung zur Rekonstitution lyophilisierter Forschungspeptide: BAC vs. Wasser, Temperatur, Vortex-Protokoll, Tabelle für 8 häufige Substanzen.",
      publishedAt: new Date("2026-04-22T08:00:00Z"),
    },
    {
      slug: "regulatorischer-rahmen-de-2026",
      title:
        "Forschungspeptide in Deutschland: regulatorischer Rahmen 2026",
      titleEmphasis: "regulatorischer Rahmen",
      excerpt:
        "AMG, BtMG, Apothekenbetriebsordnung im Forschungskontext. Was darf in-vitro verkauft werden, was nicht. Übersicht zum Stand 2026 mit Hinweis auf anwaltliche Einzelfallprüfung.",
      contentMdx: REG_BODY,
      readingMinutes: 16,
      authorSlug: "ra-s-eichhorn",
      categorySlug: "regulatorisches",
      tags: ["AMG", "BtMG", "EU-Recht"],
      relatedGlossarSlugs: ["coa", "batch-nummer"],
      featuredBatchProductSlug: null,
      seoTitle: "Forschungspeptide in Deutschland: regulatorischer Rahmen 2026",
      seoDescription:
        "AMG, BtMG, Apothekenbetriebsordnung und §73 AMG: was beim Verkauf von Forschungspeptiden in Deutschland 2026 zu beachten ist. Stand: April 2026.",
      publishedAt: new Date("2026-03-20T08:00:00Z"),
    },
    // === Methodik · 3 weitere Pillar-Artikel (PR 16) ===
    {
      slug: "janoshik-analytical-vorgestellt",
      title: "Janoshik Analytical: warum wir mit ihnen testen",
      titleEmphasis: "warum wir mit ihnen",
      excerpt:
        "Profil unseres externen Analytik-Partners. ISO-17025-Akkreditierung, Methoden-Setup und das öffentliche Verifikations-Portal, und warum wir uns gegen ein deutsches Labor entschieden haben.",
      contentMdx: JANOSHIK_BODY,
      readingMinutes: 8,
      authorSlug: "dr-m-reichert",
      categorySlug: "methodik",
      tags: ["Janoshik", "QC", "Akkreditierung"],
      relatedGlossarSlugs: ["hplc", "coa", "massenspektrometrie"],
      featuredBatchProductSlug: "tirzepatide",
      seoTitle: "Janoshik Analytical: unser externes Analytik-Lab",
      seoDescription:
        "Wir testen jede Charge bei Janoshik Analytical (Tschechien). ISO 17025, HPLC-UV plus ESI-MS, öffentliches Verifikations-Portal: Profil und Methoden.",
      publishedAt: new Date("2026-04-25T08:00:00Z"),
    },
    {
      slug: "tfa-vs-fa-mobilphase",
      title: "TFA vs. Ameisensäure in der Peptid-HPLC",
      titleEmphasis: "TFA vs. Ameisensäure",
      excerpt:
        "Welcher Modifier in der Mobilphase liefert was? Vergleich von Trifluoressigsäure und Formic Acid für Reinheits-QC vs. LC-MS-Workflows.",
      contentMdx: TFA_VS_FA_BODY,
      readingMinutes: 7,
      authorSlug: "dr-m-reichert",
      categorySlug: "methodik",
      tags: ["HPLC", "TFA", "Mobilphase"],
      relatedGlossarSlugs: ["hplc", "tfa-gradient", "chromatogramm"],
      featuredBatchProductSlug: null,
      seoTitle: "TFA vs. Ameisensäure als HPLC-Modifier im Vergleich",
      seoDescription:
        "TFA scharfe Peaks, FA MS-kompatibel: direkter Vergleich der zwei häufigsten Mobilphase-Modifier in der Forschungs-Peptid-Analytik.",
      publishedAt: new Date("2026-04-18T08:00:00Z"),
    },
    {
      slug: "esi-ms-peptid-identitaet",
      title: "ESI-MS: Identitätsbestätigung für Peptide in der Praxis",
      titleEmphasis: "Identitätsbestätigung für Peptide",
      excerpt:
        "Wie wir Peptid-Identität per Electrospray-Massenspektrometrie absichern. Multipel geladene Ionen, Adduct-Bildung, Stolperfallen, und warum HPLC alleine nicht reicht.",
      contentMdx: ESI_MS_BODY,
      readingMinutes: 9,
      authorSlug: "dr-m-reichert",
      categorySlug: "methodik",
      tags: ["MS", "ESI", "Identität"],
      relatedGlossarSlugs: ["massenspektrometrie", "hplc"],
      featuredBatchProductSlug: null,
      seoTitle: "ESI-MS für Peptid-Identität: Methodik und Stolperfallen",
      seoDescription:
        "Electrospray-Massenspektrometrie als zweite Stufe nach HPLC: wie wir Peptid-Identität bestätigen, wann Adducts irreführen und welche Charges wir ablehnen.",
      publishedAt: new Date("2026-04-12T08:00:00Z"),
    },
    // === Wirkstoffklassen · 3 weitere Pillar-Artikel ===
    {
      slug: "glp1-familie-uebersicht",
      title:
        "GLP-1-Familie: Semaglutide, Tirzepatide, Retatrutide im Vergleich",
      titleEmphasis: "Semaglutide, Tirzepatide, Retatrutide",
      excerpt:
        "Drei Substanzen, drei unterschiedliche Rezeptor-Profile. Strukturelle Unterschiede, präklinische Datenlage und Forschungs-Kontexte für die populärste Inkretin-Klasse.",
      contentMdx: GLP1_FAMILIE_BODY,
      readingMinutes: 11,
      authorSlug: "dr-h-walter",
      categorySlug: "wirkstoffklassen",
      tags: ["GLP-1", "GIP", "Inkretine"],
      relatedGlossarSlugs: ["glp-1-agonist", "peptid-sequenz", "reinheit"],
      featuredBatchProductSlug: "semaglutide",
      seoTitle: "GLP-1-Familie im Vergleich: Sema, Tirze, Reta",
      seoDescription:
        "Direktvergleich der drei GLP-1-Forschungspeptide: Rezeptor-Selektivität, Strukturen, präklinische Datenlage und In-vitro-Forschungs-Kontexte.",
      publishedAt: new Date("2026-04-08T08:00:00Z"),
    },
    {
      slug: "bpc-157-praeklinik",
      title: "BPC-157: präklinische Datenlage und Forschungs-Kontext",
      titleEmphasis: "präklinische Datenlage",
      excerpt:
        "Was die in-vitro- und Tierversuchsliteratur zu BPC-157 sagt. Untersuchte Signalwege, Stabilität und Reinheits-Anforderungen für reproduzierbare Assays.",
      contentMdx: BPC157_BODY,
      readingMinutes: 10,
      authorSlug: "dr-h-walter",
      categorySlug: "wirkstoffklassen",
      tags: ["BPC-157", "Regenerativ", "Pentadekapeptid"],
      relatedGlossarSlugs: ["peptid-sequenz", "acetat-salz", "reinheit"],
      featuredBatchProductSlug: "bpc-157",
      seoTitle: "BPC-157: präklinische Datenlage und Forschungs-Kontext",
      seoDescription:
        "Übersicht der publizierten in-vitro- und tierexperimentellen Studien zu BPC-157. Signalwege, Stabilität, Reinheits-Erwartungen.",
      publishedAt: new Date("2026-04-04T08:00:00Z"),
    },
    {
      slug: "nad-plus-mitochondrien",
      title: "NAD+: Coenzym, Sirtuin-Cofaktor, Mitochondrien-Marker",
      titleEmphasis: "Coenzym, Sirtuin-Cofaktor",
      excerpt:
        "NAD+ in der Forschung: untersuchte Signalwege (Sirtuine, PARP, Atmungskette) und warum die Lagerung deutlich anspruchsvoller ist als bei klassischen Peptiden.",
      contentMdx: NAD_BODY,
      readingMinutes: 10,
      authorSlug: "dr-h-walter",
      categorySlug: "wirkstoffklassen",
      tags: ["NAD+", "Sirtuine", "Mitochondrien"],
      relatedGlossarSlugs: ["lyophilisat", "reinheit"],
      featuredBatchProductSlug: "nad-plus",
      seoTitle: "NAD+: Forschungs-Coenzym, Lagerung, Signalwege",
      seoDescription:
        "NAD+ als Sirtuin- und PARP-Cofaktor in der präklinischen Forschung: untersuchte Pathways, Stabilitäts-Daten und Lagerungs-Empfehlungen.",
      publishedAt: new Date("2026-03-28T08:00:00Z"),
    },
    // === Lab-Practice · 1 weiterer Pillar-Artikel ===
    {
      slug: "cold-chain-versand-peptide",
      title: "Kühlkette beim Versand: was zerfällt, was nicht",
      titleEmphasis: "was zerfällt, was nicht",
      excerpt:
        "Kühlempfindliche vs. robuste Forschungspeptide. Unser Versand-Setup, Empfangs-Checkliste und saisonale Anpassungen für Sommerhitze.",
      contentMdx: COLD_CHAIN_BODY,
      readingMinutes: 8,
      authorSlug: "l-brandt",
      categorySlug: "lab-practice",
      tags: ["Kühlkette", "Versand", "Lagerung"],
      relatedGlossarSlugs: ["lyophilisat", "bacteriostatic-water"],
      featuredBatchProductSlug: null,
      seoTitle: "Kühlkette für Forschungspeptide: Versand und Lagerung",
      seoDescription:
        "Welche Forschungspeptide sind kühlempfindlich, wie versenden wir, was beim Empfang prüfen: Praxis-Leitfaden für Käufer.",
      publishedAt: new Date("2026-03-25T08:00:00Z"),
    },
    // === Regulatorisches · 1 weiterer Pillar-Artikel ===
    {
      slug: "eu-zoll-import-peptide",
      title: "EU-Zoll und Import von Forschungspeptiden",
      titleEmphasis: "EU-Zoll und Import",
      excerpt:
        "Innerhalb der EU entspannt, aus Drittländern komplex: Was ihr beim Import von Forschungspeptiden nach Deutschland und Österreich beachten müsst.",
      contentMdx: EU_ZOLL_BODY,
      readingMinutes: 9,
      authorSlug: "ra-s-eichhorn",
      categorySlug: "regulatorisches",
      tags: ["EU-Recht", "Zoll", "USt"],
      relatedGlossarSlugs: ["coa"],
      featuredBatchProductSlug: null,
      seoTitle: "EU-Zoll und Import von Forschungspeptiden: Leitfaden",
      seoDescription:
        "EU-Binnenmarkt: kein Zoll. Drittländer: Anmeldung, Einfuhrumsatzsteuer, Reagenz-Status. Compliance-Leitfaden für Käufer in DE und AT.",
      publishedAt: new Date("2026-03-15T08:00:00Z"),
    },
    // === Forschung · 1 weiterer Pillar-Artikel ===
    {
      slug: "peptid-stabilitaet-langzeit",
      title: "Peptid-Stabilität: Lyophilisat, Lösung, Frier-Tau",
      titleEmphasis: "Lyophilisat, Lösung, Frier-Tau",
      excerpt:
        "Sequenz-spezifische Stabilitätsfaktoren, T0/T30-Daten aus 30 Chargen und Best-Practice-Workflow für Aliquots, die im Tiefkühler überleben.",
      contentMdx: STABILITAET_BODY,
      readingMinutes: 12,
      authorSlug: "j-falk",
      categorySlug: "forschung",
      tags: ["Stabilität", "Lyophilisat", "Frier-Tau"],
      relatedGlossarSlugs: ["lyophilisat", "bacteriostatic-water", "reinheit"],
      featuredBatchProductSlug: null,
      seoTitle: "Peptid-Langzeit-Stabilität: Daten und Workflow",
      seoDescription:
        "Aggregierte Stabilitätsdaten aus 30 Forschungspeptid-Chargen, sequenz-spezifische Faktoren und Best-Practice-Workflow für Lager-Aliquots.",
      publishedAt: new Date("2026-03-10T08:00:00Z"),
    },
  ];

  for (const post of blogPosts) {
    const cat = blogCategoriesBySlug[post.categorySlug];
    const author = authorsBySlug[post.authorSlug];
    if (!cat) {
      console.warn(
        `  SKIP post ${post.slug}: category ${post.categorySlug} not found`,
      );
      continue;
    }
    if (!author) {
      console.warn(
        `  SKIP post ${post.slug}: author ${post.authorSlug} not found`,
      );
      continue;
    }
    const { categorySlug: _csUnused, authorSlug: _asUnused, ...data } = post;
    void _csUnused;
    void _asUnused;
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: { ...data, categoryId: cat.id, authorId: author.id },
      create: { ...data, categoryId: cat.id, authorId: author.id },
    });
  }
  console.log(`  ${blogPosts.length} blog posts upserted.`);

  // -------- FAQ Categories + Items --------
  const faqGroups: Array<{
    category: { slug: string; name: string; sortOrder: number };
    items: Array<{ question: string; answer: string }>;
  }> = [
    {
      category: {
        slug: "bestellung-versand",
        name: "Bestellung & Versand",
        sortOrder: 1,
      },
      items: [
        {
          question:
            "Wie lange dauert der Versand innerhalb Deutschlands?",
          answer:
            "Innerhalb Deutschlands liefern wir mit DHL in der Regel innerhalb von 1 bis 3 Werktagen nach Zahlungseingang. Bestellungen vor 14:00 Uhr werden meist noch am gleichen Werktag versandt.",
        },
        {
          question: "Versendet ihr in andere EU-Länder?",
          answer:
            "Ja. Wir versenden in alle EU-Mitgliedsstaaten. Lieferzeiten und Kosten variieren je nach Land. Die genauen Tarife siehst du im Checkout, sobald die Lieferadresse hinterlegt ist.",
        },
        {
          question: "Wie hoch sind die Versandkosten?",
          answer:
            "Innerhalb Deutschlands 5,99 € pauschal. Ab 200 € Bestellwert (brutto) versenden wir EU-weit kostenfrei. Auslands-Tarife stehen im Checkout.",
        },
        {
          question:
            "Wie kann ich meine Bestellung verfolgen?",
          answer:
            "Nach Versand bekommst du eine Mail mit DHL-Tracking-Link. Bestellstatus-Updates findest du außerdem im Konto unter „Meine Bestellungen“ oder als Gast unter `/order-status`.",
        },
        {
          question: "Bietet ihr Express-Versand?",
          answer:
            "Aktuell nur Standard-Versand. Bei Eilbedarf schreibe an support@chromepeps.com. Wir können in Einzelfällen DHL Express organisieren.",
        },
      ],
    },
    {
      category: {
        slug: "qualitaet-tests",
        name: "Qualität & Tests",
        sortOrder: 2,
      },
      items: [
        {
          question: "Welche Reinheits-Schwelle wendet ihr an?",
          answer:
            "Wir geben eine Charge nur frei, wenn die HPLC-Peakflächen-Reinheit ≥ 98 % beträgt. Die typische Spanne liegt bei 98,5 bis 99,4 %. Details pro Charge findest du im jeweiligen CoA.",
        },
        {
          question: "Wer testet die Chargen?",
          answer:
            "Janoshik Analytical (Tschechien) testet alle Chargen unabhängig per HPLC-UV bei 220 nm und parallel per ESI-MS zur Identitätsbestätigung.",
        },
        {
          question: "Was steht im CoA (Certificate of Analysis)?",
          answer:
            "Jeder CoA enthält Charge-Nummer, Testdatum, Methode (HPLC), Reinheits-Wert und Labor-Identität. PDF-Anhang kommt mit der Bestellbestätigungs-Mail; öffentlich verifizierbar bei janoshik.com.",
        },
        {
          question:
            "Steht die Charge-Nummer auf der Verpackung?",
          answer:
            "Ja. Jede Vial hat ein Etikett mit Substanz-Name, Lot-Nummer und Verfallsdatum. Die Lot-Nummer matcht 1:1 mit der CoA-Datei in deiner Bestellbestätigung.",
        },
        {
          question:
            "Kann ich eine Charge online verifizieren?",
          answer:
            "Über Janoshik Labs ja: deren öffentliche Verifizierungs-Seite akzeptiert die Lot-Nummer aus dem CoA. Eine eigene `/verifizieren?batch=…`-Route bei uns ist in Arbeit.",
        },
      ],
    },
    {
      category: {
        slug: "rechtliches",
        name: "Rechtliches",
        sortOrder: 3,
      },
      items: [
        {
          question:
            "Sind eure Produkte für den menschlichen Verzehr geeignet?",
          answer:
            "Nein. Alle Produkte sind ausdrücklich nur für die In-vitro-Forschung und den Laborgebrauch bestimmt. Sie sind nicht für die Anwendung am Menschen oder Tier vorgesehen. Den vollständigen Disclaimer findest du in der Produktbeschreibung und in den AGB.",
        },
        {
          question: "Wie funktioniert das Widerrufsrecht?",
          answer:
            "Als Verbraucher hast du 14 Tage Widerrufsrecht ab Erhalt der Ware. Da Forschungspeptide aus hygienischen Gründen nicht zur Rückgabe geeignet sind, prüfen wir Widerrufe einzeln. Details unter `/widerruf`.",
        },
        {
          question:
            "Kann ich als Privatperson bestellen oder muss ich Forschungseinrichtung sein?",
          answer:
            "Wir verkaufen ausschließlich an volljährige Personen mit erklärter Forschungsabsicht (in-vitro, Laborgebrauch). Im Checkout musst du diese Erklärung bestätigen; sie ist Teil unserer AGB.",
        },
        {
          question:
            "Darf ich die Produkte aus Deutschland in Drittländer re-exportieren?",
          answer:
            "Re-Export liegt in deiner Verantwortung. In manche Länder gelten zusätzliche Genehmigungs- oder Anmeldepflichten. Wir können dich nicht beim Zoll vertreten und stellen keine Export-Dokumente aus.",
        },
        {
          question:
            "Wie reklamiere ich eine fehlerhafte Lieferung?",
          answer:
            "Kontaktiere uns innerhalb von 14 Tagen ab Erhalt unter support@chromepeps.com mit Bestellnummer sowie Foto- oder Beschreibungs-Belegen. Wir prüfen den Fall und finden eine Lösung, entweder Ersatz oder Erstattung.",
        },
      ],
    },
  ];

  for (const group of faqGroups) {
    const cat = await prisma.fAQCategory.upsert({
      where: { slug: group.category.slug },
      update: {
        name: group.category.name,
        sortOrder: group.category.sortOrder,
      },
      create: group.category,
    });
    for (let i = 0; i < group.items.length; i++) {
      const item = group.items[i];
      // Items haben kein natürliches Slug-Feld; wir nutzen den ersten
      // 60-Zeichen-Question-Hash als Lookup-Pseudokey via findFirst.
      const existing = await prisma.fAQItem.findFirst({
        where: { categoryId: cat.id, question: item.question },
      });
      if (existing) {
        await prisma.fAQItem.update({
          where: { id: existing.id },
          data: { answer: item.answer, sortOrder: i + 1 },
        });
      } else {
        await prisma.fAQItem.create({
          data: {
            categoryId: cat.id,
            question: item.question,
            answer: item.answer,
            sortOrder: i + 1,
          },
        });
      }
    }
  }
  console.log(
    `  ${faqGroups.length} FAQ categories with ${faqGroups.reduce((s, g) => s + g.items.length, 0)} items upserted.`,
  );

  // -------- Glossar Terme --------
  const glossarTerms = [
    {
      slug: "hplc",
      term: "HPLC",
      acronym: "Hochleistungs-Flüssigchromatographie",
      shortDef:
        "Analytische Methode zur Trennung von Substanzen anhand ihrer Wechselwirkung mit einer stationären Phase. Goldstandard für Reinheitsbestimmung von Peptiden.",
      relatedPostSlugs: ["hplc-reinheitsanalyse"],
    },
    {
      slug: "lyophilisat",
      term: "Lyophilisat",
      acronym: null,
      shortDef:
        "Gefriergetrocknete Substanz, frei von Wasser, in einem porösen Kuchen (engl. Cake). Erhöhte Lagerstabilität gegenüber gelösten Peptiden.",
      relatedPostSlugs: ["lyophilisat-rekonstitution"],
    },
    {
      slug: "glp-1-agonist",
      term: "GLP-1-Agonist",
      acronym: null,
      shortDef:
        "Wirkstoffklasse, die den Glucagon-like-Peptide-1-Rezeptor aktiviert. Tirzepatid ist ein dualer GIP/GLP-1-Agonist; Semaglutid ein selektiver GLP-1R-Agonist.",
      relatedPostSlugs: [],
    },
    {
      slug: "bacteriostatic-water",
      term: "Bacteriostatic Water",
      acronym: "BAC",
      shortDef:
        "Wasser für Injektionszwecke mit 0,9 % Benzylalkohol als bakteriostatischem Konservierungsmittel. In-vitro-Standard für Rekonstitution lyophilisierter Peptide.",
      relatedPostSlugs: ["lyophilisat-rekonstitution"],
    },
    {
      slug: "peptid-sequenz",
      term: "Peptid-Sequenz",
      acronym: null,
      shortDef:
        "Reihenfolge der Aminosäuren in einem Peptid, in N→C-Richtung notiert (Einbuchstaben- oder Dreibuchstaben-Code). Beispiel BPC-157: GEPPPGKPADDAGLV.",
      relatedPostSlugs: [],
    },
    {
      slug: "cas-nummer",
      term: "CAS-Nummer",
      acronym: "CAS RN",
      shortDef:
        "Eindeutige numerische Kennung des Chemical Abstracts Service. Identifiziert eine chemische Substanz unabhängig von Trivial- oder Handelsnamen.",
      relatedPostSlugs: [],
    },
    {
      slug: "coa",
      term: "Certificate of Analysis",
      acronym: "CoA",
      shortDef:
        "Dokument des Analyselabors mit Reinheits-, Identitäts- und Massenwerten der getesteten Charge. Bei ChromePeps mit jeder Bestellung als PDF; öffentlich verifizierbar bei janoshik.com.",
      relatedPostSlugs: ["hplc-reinheitsanalyse"],
    },
    {
      slug: "reinheit",
      term: "Reinheit",
      acronym: null,
      shortDef:
        "Anteil des deklarierten Peptids an der Gesamtmasse, in HPLC-UV als prozentuale Peakfläche relativ zur Summe aller Peaks bei 220 nm.",
      relatedPostSlugs: ["hplc-reinheitsanalyse"],
    },
    {
      slug: "massenspektrometrie",
      term: "Massenspektrometrie",
      acronym: "MS",
      shortDef:
        "Verfahren zur Bestimmung der Molmasse durch Ionisation und Trennung der Ionen im elektrischen Feld. Bei Peptiden Pflichtprüfung zur Identitätsbestätigung neben HPLC.",
      relatedPostSlugs: [],
    },
    {
      slug: "aminosaeure",
      term: "Aminosäure",
      acronym: "AA",
      shortDef:
        "Organisches Molekül mit Amino- (−NH₂) und Carboxylgruppe (−COOH). Baustein aller Peptide; in der Natur kommen 20 proteinogene Varianten vor.",
      relatedPostSlugs: [],
    },
    {
      slug: "acetat-salz",
      term: "Acetat-Salz",
      acronym: null,
      shortDef:
        "Häufige Salzform synthetischer Peptide. Verbessert Löslichkeit und Stabilität gegenüber freier Base; in der HPLC oft als Restbestandteil im Massenanteil sichtbar.",
      relatedPostSlugs: ["lyophilisat-rekonstitution"],
    },
    {
      slug: "batch-nummer",
      term: "Batch-Nummer",
      acronym: "Lot",
      shortDef:
        "Eindeutiger Identifier einer Produktionscharge. Jede Charge erhält bei Eingang eine Lot-Nummer und wird separat HPLC-getestet; das ist die Voraussetzung für Rückverfolgbarkeit.",
      relatedPostSlugs: [],
    },
    {
      slug: "chromatogramm",
      term: "Chromatogramm",
      acronym: null,
      shortDef:
        "Grafische Auftragung des Detektorsignals (UV-Absorption bei 220 nm) gegen die Retentionszeit. Peakflächen-Verhältnis liefert die prozentuale Reinheit.",
      relatedPostSlugs: ["hplc-reinheitsanalyse"],
    },
    {
      slug: "ghk-cu",
      term: "GHK-Cu",
      acronym: null,
      shortDef:
        "Tripeptid Glycyl-L-histidyl-L-lysin in Kupfer-(II)-Komplex. In dermatologisch-regenerativen In-vitro-Modellen prominent untersucht.",
      relatedPostSlugs: [],
    },
    {
      slug: "tfa-gradient",
      term: "TFA-Gradient",
      acronym: null,
      shortDef:
        "Ein in der Reverse-Phase-HPLC üblicher Mobilphasen-Gradient: zunehmender Acetonitril-Anteil mit konstanter Trifluoressigsäure-Modifikation. Trennt Peptide nach Hydrophobie.",
      relatedPostSlugs: ["hplc-reinheitsanalyse"],
    },
  ];

  for (const def of glossarTerms) {
    await prisma.glossarTerm.upsert({
      where: { slug: def.slug },
      update: {
        term: def.term,
        acronym: def.acronym,
        shortDef: def.shortDef,
        relatedPostSlugs: def.relatedPostSlugs,
      },
      create: def,
    });
  }
  console.log(`  ${glossarTerms.length} glossar terms upserted.`);

  console.log("Wissen seeded.");
}

// ============================================================
// Wissens-Markdown-Bodies — separate Konstanten damit der Seed
// schlank bleibt und der Long-Form-Content reviewbar ist.
// ============================================================

const HPLC_BODY = `## Einleitung

Reinheit ist bei Forschungspeptiden kein Marketing-Wert. Sie ist die Voraussetzung dafür, dass ein In-vitro-Experiment überhaupt interpretierbar bleibt. Eine 92-%-Charge enthält nicht bloss eine etwas andere Konzentration: sie enthält 8 % Verunreinigungen, deren biologische Aktivität in der Regel **nicht** charakterisiert ist und die ein Assay-Ergebnis vollständig verschieben können.

Dieser Artikel beschreibt die Pipeline, mit der wir gemeinsam mit Janoshik Labs jede Charge testen, bevor sie freigegeben wird. Methode, Säulenwahl, Auswertung. Und: warum wir bei einer Peakflächen-Reinheit von ≥ 98 % freigeben, nicht bei den oft kommunizierten ≥ 99 %.

> [!NOTE]
> Alle hier gezeigten Daten stammen aus realen, veröffentlichten Chargen-Analysen. Die zugehörigen CoAs sind unter janoshik.com/verification öffentlich verifizierbar.

## Methode

Die Pipeline besteht aus vier Schritten: Probenvorbereitung, Trennung per Reverse-Phase-HPLC, UV-Detektion bei 220 nm sowie paralleler Massen-Bestätigung per ESI-MS. Wir laufen jede Charge **doppelt**: einmal direkt nach Eingang, ein zweites Mal nach 30 Tagen Lagerung bei –24 °C, um Zerfallsdrift früh zu erkennen.

### Säulenwahl & Mobilphase

Standardmäßig nutzen wir eine \`C18\`-Säule (250 × 4,6 mm, 5 µm) mit einem TFA-modifizierten Acetonitril/Wasser-Gradienten. Für stark hydrophobe Sequenzen (z. B. lipidierte GLP-1-Agonisten) wechseln wir auf eine \`C8\`-Phase mit angepasster Initial-Konzentration.

#### Standardparameter

- Säule: C18, 250 × 4,6 mm, 5 µm Partikel
- Flussrate: 1,0 mL/min
- Detektion: UV 220 nm (Hauptkanal), 280 nm (Nebenkanal)
- Injektionsvolumen: 20 µL einer 1 mg/mL-Lösung
- Laufzeit: 35 min linearer Gradient + 5 min Konditionierung

### Probenvorbereitung

Lyophilisate werden in 0,1 % TFA in Wasser auf 1 mg/mL gelöst, kurz vortexiert und für 60 Sekunden bei 14 000 × g zentrifugiert, um etwaige unlösliche Partikel zu entfernen. Aus dem Überstand wird in das HPLC-Vial pipettiert.

> Eine schlecht vorbereitete Probe macht den besten Detektor blind. Die Reinheits-Zahl, die hinten herauskommt, ist nur so gut wie der Tropfen, der vorne ins System geht.

## Auswertung

Die prozentuale Reinheit ergibt sich aus dem Verhältnis der Peakfläche der Hauptsubstanz zur Summe aller integrierten Peakflächen im UV-220-nm-Chromatogramm:

\`\`\`text
reinheit_% = (A_haupt / Σ A_alle) × 100

# Beispiel Lot CS-se5-0116:
# A_haupt = 4 218 421
# Σ A_alle = 4 252 612
# → 4218421 / 4252612 × 100 = 99.20 %
\`\`\`

### Reinheitsdaten · letzte 30 Chargen

Aggregierte Werte aus den 30 zuletzt veröffentlichten CoAs:

| Substanz         | Chargen | Ø Reinheit | Min      | Max      |
|------------------|---------|------------|----------|----------|
| Tirzepatid 5 mg  | 8       | 99,18 %    | 98,74 %  | 99,42 %  |
| Semaglutid 5 mg  | 7       | 98,92 %    | 98,31 %  | 99,18 %  |
| BPC-157 5 mg     | 6       | 99,05 %    | 98,62 %  | 99,34 %  |
| GHK-Cu 50 mg     | 5       | 98,41 %    | 98,02 %  | 98,81 %  |
| NAD+ 500 mg      | 4       | 98,77 %    | 98,19 %  | 99,04 %  |

## Grenzen der Methode

HPLC-UV bei 220 nm ist robust und gut etabliert, hat aber Schattenseiten:

1. Co-eluierende Verunreinigungen mit identischer Retentionszeit werden nicht aufgelöst. Genau dafür gibt es die parallele MS-Bestätigung.
2. Sehr kurze Sequenzen (≤ 4 AA) zeigen schwache UV-Absorption und benötigen eine sensitivere Wellenlänge oder ELSD.
3. Endotoxin- und Restsolvenzmessungen sind *nicht* Teil der Reinheits-Zahl und werden separat bestimmt.

> [!WARNING]
> Die hier beschriebene Pipeline gilt für strikt in-vitro-Forschungsanwendungen. Sie ist **nicht** äquivalent zu einer GMP-Pharmazie-Freigabe und ersetzt keine klinische Charge.

## Fazit

Eine reproduzierbare HPLC-Pipeline ist die Basis jeder seriösen Peptid-Beschaffung. Wir veröffentlichen jede einzelne Charge. Wer nachschauen möchte, findet Lot, Methode und Chromatogramm-Auswertung im jeweiligen CoA. Wenn etwas in den Daten nicht stimmt, schreibt uns: labs@chromepeps.com.

> [!IMPORTANT]
> Forschungsgebrauch: Inhalt dieses Artikels bezieht sich ausdrücklich auf In-vitro- und Laborkontexte. Keine Empfehlung für Anwendung am Menschen.
`;

const LYO_BODY = `## Einleitung

Lyophilisate sind im Vergleich zu gelösten Peptiden lagerstabil und transportabel. Aber das Rekonstitutionsritual entscheidet, ob am Ende eine homogene, korrekt konzentrierte Lösung oder ein vergeblich gelöster Pellet entsteht. Drei Variablen kommen zusammen: Lösungsmittel, Temperatur und mechanisches Vorgehen.

## Lösungsmittel-Wahl

Für die meisten in-vitro-Anwendungen reicht **steriles Wasser** oder **Bacteriostatic Water (BAC)**. BAC enthält 0,9 % Benzylalkohol und ist damit über 28 Tage hinweg stabil; sinnvoll, wenn Mehrfach-Entnahmen aus derselben Vial geplant sind.

> [!NOTE]
> Phosphat-gepufferte Saline (PBS) als Lösungsmittel kann bei manchen Peptiden (z. B. lipidierten Sequenzen) zu Mizellen-Bildung führen. Für initiale Stocks lieber TFA-haltiges Wasser oder reines BAC.

### Empfohlene Verdünnungen

Tabelle gilt für Standard-Lyophilisate; bei abweichendem Lot-Cake ggf. anpassen:

| Substanz         | Vial-Inhalt | BAC-Volumen | Endkonzentration |
|------------------|-------------|-------------|------------------|
| Tirzepatid       | 5 mg        | 2,0 mL      | 2,5 mg/mL        |
| Semaglutid       | 5 mg        | 2,0 mL      | 2,5 mg/mL        |
| BPC-157          | 5 mg        | 5,0 mL      | 1,0 mg/mL        |
| TB-500           | 5 mg        | 5,0 mL      | 1,0 mg/mL        |
| GHK-Cu           | 50 mg       | 5,0 mL      | 10,0 mg/mL       |
| Selank           | 5 mg        | 2,0 mL      | 2,5 mg/mL        |
| PT-141           | 10 mg       | 2,0 mL      | 5,0 mg/mL        |
| NAD+             | 500 mg      | 5,0 mL      | 100 mg/mL        |

## Temperatur & Mechanik

1. Vial vor dem Anstechen 10 Minuten auf Raumtemperatur kommen lassen. Kondenswasser im Cake ist eine vermeidbare Lösungsstörung.
2. Lösungsmittel **langsam an die Vial-Wand** pipettieren, nicht direkt auf den Cake. Das Peptid soll von unten nach oben hydratisieren.
3. **Nicht schütteln, nicht vortexieren.** Sanftes Rollen oder Schwenken über ein bis zwei Minuten reicht. Vortex zerschert empfindliche Sequenzen und kann Reinheitswerte messbar drücken.
4. Wenn nach 5 Minuten noch Trübung sichtbar ist: weitere 10 Minuten bei Raumtemperatur stehen lassen, dann erneut prüfen.

> Vortex ist die häufigste vermeidbare Schadensursache bei der Rekonstitution. Wer einmal eine 99-prozentige Charge nach Vortex auf 96 % gemessen hat, lässt es ab da bleiben.

## Lagerung nach Rekonstitution

- BAC-Lösungen: 28 Tage bei 2 bis 8 °C, dann verwerfen.
- Reines Wasser ohne Konservierung: 14 Tage bei 2 bis 8 °C.
- Tieffrieren von gelösten Peptiden ist möglich, aber nicht ohne Risiko: Frier-Tau-Zyklen begünstigen Aggregation. Wenn nötig, in Aliquots à 100 µL portionieren.

> [!WARNING]
> Die hier beschriebene Pipeline ist für In-vitro-Forschung dokumentiert. Sie ist **keine** Empfehlung für die Anwendung am Menschen oder Tier.
`;

const REG_BODY = `## Einleitung

Der Vertrieb von Forschungspeptiden in Deutschland berührt mehrere Rechtsgebiete: das Arzneimittelgesetz (AMG), das Heilmittelwerbegesetz (HWG), das Betäubungsmittelgesetz (BtMG) sowie wettbewerbs- und apothekenrechtliche Regelungen. Eine pauschale „Reagenz-Klausel", die diesen Markt rechtlich klar absichert, existiert nicht. Dieser Beitrag ordnet die Lage zum Stand 2026 ein und benennt die Punkte, an denen wir die größten praktischen Risiken sehen.

> [!IMPORTANT]
> Dieser Beitrag ist eine fachliche Einordnung und ausdrücklich **keine Rechtsberatung**. Für den konkreten Vertrieb empfiehlt sich vor Aufnahme der Geschäftstätigkeit eine schriftliche Einschätzung durch eine auf Arzneimittel- und Apothekenrecht spezialisierte Kanzlei.

## AMG und „Reagenz für die In-vitro-Forschung"

Die Abgrenzung zwischen Arzneimittel im Sinne von § 2 AMG und reinem Forschungsreagenz ist in der Praxis nicht trivial. Eine Substanz gilt als Arzneimittel, sobald sie zur Anwendung am oder im menschlichen Körper bestimmt ist oder durch ihre Funktion entsprechende Eigenschaften hat. Die Vermarktung als „nur für die In-vitro-Forschung" beeinflusst die Zweckbestimmung, hebt aber die objektiven Eigenschaften einer Substanz nicht auf.

Konkret bedeutet das:

- Substanzen, die als zugelassene Arzneimittel auf dem EU-Markt existieren (z. B. Semaglutide als Ozempic/Wegovy, Tirzepatide als Mounjaro/Zepbound, Tesamorelin als Egrifta, Bremelanotide als Vyleesi), werden von Behörden und Gerichten häufig auch dann als Arzneimittel behandelt, wenn ein Anbieter sie ausdrücklich als Forschungsreagenz deklariert.
- Aufsichtsbehörden in mehreren Bundesländern haben in den vergangenen Jahren Verkaufsverbote und Strafanzeigen gegen Anbieter von „Research Peptides" ausgesprochen. Die Rechtsprechung dazu ist nicht einheitlich und entwickelt sich weiter.
- Werbung mit gesundheits- oder leistungsbezogenen Aussagen ist nach HWG bereits dann problematisch, wenn sie nahelegt, dass die Substanz beim Menschen wirkt.

### Was im Vertrieb in jedem Fall zu vermeiden ist

1. Dosierungs-, Anwendungs- oder Therapieempfehlungen für den Menschen oder das Tier.
2. Vorher-Nachher-Darstellungen, Erfolgsversprechen, Heilungs- oder Linderungsbehauptungen.
3. Indikationsbezogene Bewerbung („gegen Diabetes", „zur Gewichtsabnahme", „zur Wundheilung").
4. Werbung, die den Forschungsdisclaimer faktisch konterkariert (z. B. Lifestyle-Imagery in Kontext einer Substanz, die als Arzneimittel zugelassen ist).

## BtMG-Relevanz

Die im Sortiment geführten Peptide (Semaglutide, Tirzepatide, Retatrutide, BPC-157, TB-500, GHK-Cu, CJC-1295, Ipamorelin, NAD+, Tesamorelin, Selank, PT-141) fallen nach derzeitigem Stand nicht unter das BtMG. Synthetische Cannabinoide, Opioid-Analoga und andere BtMG- oder NpSG-pflichtige Substanzen werden bei ChromePeps nicht angeboten.

## Heilmittelwerbegesetz (HWG) und Wettbewerbsrecht

Aussagen wie „synergistische Wirkung", „bewährte Therapie", „überlegene Wirksamkeit" oder ähnliche Formulierungen sind im Forschungskontext nicht nur wissenschaftlich häufig nicht gedeckt, sondern auch werberechtlich riskant. Mitbewerber- und Verbraucherschutzverbände (z. B. die Wettbewerbszentrale) können solche Aussagen abmahnen, unabhängig davon, ob ein Verbraucher konkret geschädigt wurde.

## Praktische Konsequenzen für Käufer

- **Erklärung im Checkout:** Die Bestätigung der Forschungsabsicht ist Teil des Vertragsschlusses und dokumentiert die Zweckbestimmung der Bestellung.
- **Re-Export in Drittländer:** Liegt vollständig im Verantwortungsbereich des Käufers. Wir stellen keine Export-Zertifikate aus und übernehmen keine Zollvertretung.
- **Verwendung am Menschen oder Tier:** Ist nicht Gegenstand des Liefervertrags. Die Substanzen sind nicht zur Anwendung am Menschen oder Tier zugelassen.

## Was wir nicht beraten

Wir geben keine Auskunft zu Dosierungen, Anwendungen, Rekonstitutionsprotokollen für die Eigenanwendung oder zu medizinischen Fragen. Entsprechende Anfragen beantworten wir konsequent mit einem Verweis auf qualifizierte ärztliche oder pharmazeutische Beratung.

> [!IMPORTANT]
> Forschungsgebrauch: Dieser Beitrag bezieht sich ausschließlich auf den Vertrieb von Substanzen für die In-vitro-Forschung. Keine Empfehlung für Anwendung am Menschen oder Tier. Keine Rechtsberatung.
`;

// Nur ausführen wenn dieses File DIREKT gestartet wird (z.B. per
// `prisma db seed`). Wenn ein anderes Script `seedWissen` importiert,
// soll main() NICHT autom. laufen — sonst würde ein „nur Wissen seeden"-
// Skript unbeabsichtigt auch Admin/Categories/Products etc. anlegen.
if (require.main === module) {
  main()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

// `prisma` als auto-disconnecting Singleton exportieren — andere Skripte
// (z.B. scripts/seed-wissen-only.ts) reusen diesen Client damit nicht
// zwei parallele Connection-Pools entstehen.
export { prisma };
