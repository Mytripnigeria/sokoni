import { IsIn } from 'class-validator';

import { BOOST_PLAN_IDS, type BoostPlanId } from './boost-plans.js';

export class StartBoostDto {
  @IsIn(BOOST_PLAN_IDS)
  plan!: BoostPlanId;
}
