/**
 * The academy's own words: its claims, its questions and how joining works.
 *
 * Programmes, classes and instructors are **not** here: they come from the
 * API, so whatever staff enter in the back office is what the site shows.
 * This file once held all three as hardcoded arrays, plus testimonials,
 * ratings and graduate counts nobody had collected (audit D-01).
 *
 * **The claims (AB-1, `product-docs/13_ACADEMY_BUSINESS_SPEC.md`).** The
 * owner confirmed these six on 8 December 2026. They live only here: the
 * "Why Kuyash Academy" block and the FAQ read them, so a claim that stops being
 * true is changed in one place. `tests/academy-claims.test.ts` pins it.
 */

export interface AcademyClaim {
  title: string;
  /** One sentence. */
  text: string;
}

const NABTEB = "Our core programmes are certified under NABTEB, so certificates are recognised across Nigeria.";
const RESEARCH = "Students join research projects run in partnership with IITA and the University of Ibadan.";
const SCHOLARSHIPS = "We run scholarships with the Bank of Agriculture for young farmers aged 18 to 35.";
const PLACEMENT = "Graduates get job placement support through our industry partners.";
const INSTRUCTORS = "You learn from PhD agronomists, certified veterinarians and industry specialists.";
const FIELDWORK = "60% of every programme is supervised fieldwork on our working farm.";

export const ACADEMY_CLAIMS: AcademyClaim[] = [
  { title: "NABTEB certified", text: NABTEB },
  { title: "Research with IITA and the University of Ibadan", text: RESEARCH },
  { title: "Scholarships with the Bank of Agriculture", text: SCHOLARSHIPS },
  { title: "Job placement support", text: PLACEMENT },
  { title: "Qualified instructors", text: INSTRUCTORS },
  { title: "60% fieldwork", text: FIELDWORK },
];

export interface FAQItem {
  question: string;
  answer: string;
}

export const ACADEMY_FAQS: FAQItem[] = [
  {
    question: "Who can enrol in the academy?",
    answer:
      "Anyone with an interest in farming: school leavers, graduates, people changing careers and farmers who want to learn more. Beginner programmes need no farming experience.",
  },
  {
    question: "Are your certificates recognised nationally?",
    answer: `${NABTEB} They count for employment, business registration and further study.`,
  },
  {
    question: "Is accommodation available for students from other states?",
    answer:
      "Yes, for short courses and full programmes. Contact us for availability and rates.",
  },
  {
    question: "Do you offer payment plans or scholarships?",
    answer: `We offer instalment plans for full programmes. ${SCHOLARSHIPS}`,
  },
  {
    question: "What happens after I finish a programme?",
    answer: `You receive a certificate of completion. ${PLACEMENT}`,
  },
  {
    question: "How practical is the training?",
    answer: `${FIELDWORK} You work with livestock, crops, fish ponds and equipment, and theory is taught to explain what you are doing.`,
  },
];

/** How joining works, step by step (AB-2's "How joining works"). */
export const ADMISSION_STEPS = [
  { step: "01", title: "Apply online", description: "Fill in the application form with your details and the programme you want.", icon: "ClipboardList" },
  { step: "02", title: "Application review", description: "Our admissions team reviews your application within 48 hours.", icon: "Search" },
  { step: "03", title: "Interview", description: "A short interview, online or in person, to understand your goals.", icon: "MessageSquare" },
  { step: "04", title: "Admission and payment", description: "You receive your admission letter and confirm your place.", icon: "CheckCircle" },
  { step: "05", title: "Orientation", description: "Two days to meet the farm, the instructors and the other students.", icon: "Users" },
  { step: "06", title: "Practical training", description: "Hands-on learning on our working farm in Uke Karu.", icon: "Sprout" },
  { step: "07", title: "Assessment", description: "Practical assessments and a project.", icon: "BarChart2" },
  { step: "08", title: "Certification", description: "You graduate with a certificate and a portfolio of your work.", icon: "Award" },
];
