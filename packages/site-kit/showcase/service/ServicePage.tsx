/**
 * A service's page: its own design when it is one of the seven built-in
 * services, the shared template for any other published service.
 *
 * The public route and the back office's preview both render this, so staff
 * see the page a visitor will. No data fetching here; the caller passes the
 * record, the view and the shop's products.
 */

import type { ComponentType } from "react";

import type { DesignedSlug } from "../../data/service-pages";
import { hasOwnDesign } from "../../data/service-pages";

import { CropProduction } from "./designs/CropProduction";
import { FishFarming } from "./designs/FishFarming";
import { GroundnutOil } from "./designs/GroundnutOil";
import { Livestock } from "./designs/Livestock";
import { PalmOil } from "./designs/PalmOil";
import { PaperCrate } from "./designs/PaperCrate";
import { Poultry } from "./designs/Poultry";
import { ServiceTemplate } from "./ServiceTemplate";
import type { ServicePageProps } from "./view";

const DESIGNS: Record<DesignedSlug, ComponentType<ServicePageProps>> = {
  "crop-vegetable-production": CropProduction,
  "fish-farming": FishFarming,
  livestock: Livestock,
  poultry: Poultry,
  "palm-oil-production": PalmOil,
  "groundnut-oil-production": GroundnutOil,
  "paper-crate-manufacturing": PaperCrate,
};

export function ServicePage(props: ServicePageProps) {
  const { slug } = props.view;
  if (!hasOwnDesign(slug)) return <ServiceTemplate view={props.view} products={props.products} />;
  const Design = DESIGNS[slug];
  return <Design {...props} />;
}
