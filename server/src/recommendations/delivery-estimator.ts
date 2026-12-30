import type { DeliveryEstimate, DeliveryEstimator } from './recommendation-types.js';

interface StubDeliveryEstimatorOptions {
  travelTimeMinutes: number;
  bufferMinutes?: number;
  now?: () => Date;
}

export function createStubDeliveryEstimator(
  options: StubDeliveryEstimatorOptions,
): DeliveryEstimator {
  const now = options.now ?? (() => new Date());

  return {
    async estimate(request): Promise<DeliveryEstimate> {
      const bufferMinutes = options.bufferMinutes ?? 30;
      const totalMinutes =
        request.preparationMinutes + options.travelTimeMinutes + bufferMinutes;

      return {
        preparationMinutes: request.preparationMinutes,
        travelTimeMinutes: options.travelTimeMinutes,
        bufferMinutes,
        totalMinutes,
        estimatedArrivalAt: new Date(now().getTime() + totalMinutes * 60_000),
        source: 'stub',
        isFallback: false,
      };
    },
  };
}
