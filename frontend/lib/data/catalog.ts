export interface CatalogProgram {
  id: string;
  classId?: number;
  title: string;
  category: string;
  department: string;
  summary: string;
  duration: string;
  durationMonths: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  certification: string;
  certType: string;
  format: "Full-Time" | "Part-Time" | "Weekend";
  practicalPercent: number;
  enrollmentStatus: "Open" | "Closing Soon" | "Sold Out" | "Coming Soon";
  seatsLeft: number;
  totalSeats: number;
  price: number;
  rating: number;
  reviewCount: number;
  enrolledCount: number;
  instructor: { name: string; initials: string; color: string };
  careerOutcomes: string[];
  industryDemand: "High" | "Very High" | "Critical";
  tags: string[];
  image: string;
  icon: string;
  color: string;
  trending?: string;
  featured?: boolean;
  careerPaths: string[];
  learningPathway: string;
  employmentRate: number;
  skills: string[];
}

export const CATALOG_PROGRAMS: CatalogProgram[] = [
  {
    id: "animal-husbandry",
    classId: 2,
    title: "Animal Husbandry",
    category: "Animal Husbandry",
    department: "Livestock Sciences",
    summary: "Comprehensive cattle, sheep, goat, and poultry production with modern veterinary science, feed management, and biosecurity protocols.",
    duration: "4 Months",
    durationMonths: 4,
    level: "Beginner",
    certification: "NABTEB Certified",
    certType: "NABTEB",
    format: "Full-Time",
    practicalPercent: 70,
    enrollmentStatus: "Open",
    seatsLeft: 5,
    totalSeats: 20,
    price: 150000,
    rating: 4.9,
    reviewCount: 87,
    enrolledCount: 312,
    instructor: { name: "Alhaji Musa Garba", initials: "MG", color: "#2d5f3f" },
    careerOutcomes: ["Livestock Farm Manager", "Animal Husbandry Entrepreneur", "Veterinary Extension Officer"],
    industryDemand: "Very High",
    tags: ["cattle", "goats", "sheep", "poultry", "biosecurity", "feed"],
    image: "https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?q=80&w=800",
    icon: "Beef",
    color: "#2d5f3f",
    trending: "Most Popular",
    featured: true,
    careerPaths: ["Livestock Farm Manager", "Agricultural Entrepreneur"],
    learningPathway: "Livestock Mastery",
    employmentRate: 90,
    skills: ["Feed formulation", "Disease prevention", "Housing design", "Biosecurity protocols"],
  },
  {
    id: "aquaculture",
    classId: 3,
    title: "Fisheries & Aquaculture",
    category: "Fisheries & Aquaculture",
    department: "Aquatic Sciences",
    summary: "Catfish and tilapia production from pond setup to harvest, covering recirculating systems, water quality, and full value chain management.",
    duration: "3 Months",
    durationMonths: 3,
    level: "Beginner",
    certification: "NABTEB Certified",
    certType: "NABTEB",
    format: "Full-Time",
    practicalPercent: 65,
    enrollmentStatus: "Open",
    seatsLeft: 14,
    totalSeats: 20,
    price: 115000,
    rating: 4.9,
    reviewCount: 103,
    enrolledCount: 427,
    instructor: { name: "Mrs. Ngozi Eze", initials: "NE", color: "#2d5f3f" },
    careerOutcomes: ["Aquaculture Specialist", "Fish Farm Entrepreneur", "Fisheries Officer"],
    industryDemand: "Critical",
    tags: ["catfish", "tilapia", "pond", "water quality", "harvest"],
    image: "https://images.unsplash.com/photo-1535591273668-578e31182c4f?q=80&w=800",
    icon: "Fish",
    color: "#2d5f3f",
    trending: "High Employment Rate",
    featured: true,
    careerPaths: ["Aquaculture Specialist", "Agricultural Entrepreneur"],
    learningPathway: "Aquatic Farming",
    employmentRate: 94,
    skills: ["Pond construction", "Water quality testing", "Fish nutrition", "Market integration"],
  },
  {
    id: "crop",
    classId: 1,
    title: "Crop Production",
    category: "Crop Production",
    department: "Plant Sciences",
    summary: "Soil science, precision planting, integrated pest management, post-harvest handling, and crop rotation systems for maximum yield.",
    duration: "4 Months",
    durationMonths: 4,
    level: "Beginner",
    certification: "NABTEB Certified",
    certType: "NABTEB",
    format: "Full-Time",
    practicalPercent: 60,
    enrollmentStatus: "Open",
    seatsLeft: 8,
    totalSeats: 20,
    price: 100000,
    rating: 4.7,
    reviewCount: 91,
    enrolledCount: 356,
    instructor: { name: "Dr. Chukwuemeka Obi", initials: "CO", color: "#2d5f3f" },
    careerOutcomes: ["Crop Production Manager", "Agricultural Extension Officer", "Farm Entrepreneur"],
    industryDemand: "Very High",
    tags: ["soil", "planting", "pest control", "harvest", "rotation"],
    image: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?q=80&w=800",
    icon: "Wheat",
    color: "#2d5f3f",
    trending: "Editor's Choice",
    featured: true,
    careerPaths: ["Agricultural Extension Officer", "Farm Operations Manager"],
    learningPathway: "Crop Excellence",
    employmentRate: 86,
    skills: ["Soil testing", "Crop rotation", "Organic pest control", "Post-harvest handling"],
  },
];

export const LEARNING_PATHWAYS = [
  {
    id: "livestock-mastery",
    title: "Livestock Mastery",
    description: "Comprehensive cattle, sheep, goat, and poultry production — a complete animal husbandry career pathway.",
    color: "#2d5f3f",
    icon: "Beef",
    programs: ["animal-husbandry"],
  },
  {
    id: "crop-excellence",
    title: "Crop Excellence",
    description: "From soil science to harvest — everything a modern crop production specialist needs.",
    color: "#2d5f3f",
    icon: "Wheat",
    programs: ["crop"],
  },
  {
    id: "aquatic-farming",
    title: "Aquatic Farming",
    description: "Complete fisheries and aquaculture specialisation from pond setup to market.",
    color: "#2d5f3f",
    icon: "Fish",
    programs: ["aquaculture"],
  },
];

export const CAREER_PATHS = [
  { id: "livestock-manager", title: "Livestock Farm Manager", programs: ["animal-husbandry"] },
  { id: "aquaculture-specialist", title: "Aquaculture Specialist", programs: ["aquaculture"] },
  { id: "extension-officer", title: "Agricultural Extension Officer", programs: ["crop"] },
];

export const CATALOG_STATS = [
  { value: 3, suffix: "", label: "Active Programs" },
  { value: 500, suffix: "+", label: "Graduates Trained" },
  { value: 8, suffix: "", label: "Industry Partners" },
  { value: 98, suffix: "%", label: "Certification Rate" },
  { value: 90, suffix: "%", label: "Employment Rate" },
];
