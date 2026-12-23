export interface MeasureRequest {
    weightKg: number | null;
    bicepsCm: number | null;
    waistCm: number | null;
    hipCm: number | null;
    chestCm: number | null;
    neckCm: number | null;
    thighCm: number | null;
}

export interface MeasureResponse {
    id: number;
    weightKg: number | null;
    bicepsCm: number | null;
    waistCm: number | null;
    hipCm: number | null;
    chestCm: number | null;
    neckCm: number | null;
    thighCm: number | null;
    measuredAt: string;
}