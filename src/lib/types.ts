export type InformationState =
  | "Estimated"
  | "Scheduled"
  | "Outdated"
  | "Unavailable";

export type SourceType =
  | "official_operator"
  | "transport_authority"
  | "station_timetable"
  | "verified_survey"
  | "unverified_report";

export type VerificationStatus = "verified" | "provisional" | "unverified";

export interface SourceRecord {
  sourceId: string;
  name: string;
  sourceType: SourceType;
  authorityPriority: number;
  verificationStatus: VerificationStatus;
  freshnessThresholdHours: number;
  updatedAt: string; // ISO 8601
  retrievedAt: string; // ISO 8601
}

export interface StopLocation {
  stopId: string;
  name: string;
  town: string;
  district: string;
  aliases: string[];
  landmark?: string;
  lat?: number | null;
  lng?: number | null;
  isActive: boolean;
}

export interface BusRoute {
  routeId: string;
  routeCode: string;
  name: string;
  operator: string;
  serviceType: "Ordinary" | "Express" | "Semi-Deluxe" | "Night Regional";
  directionLabel: string;
  isActive: boolean;
  sourceId: string;
  updatedAt: string;
  version: number;
}

export interface ServiceCalendar {
  calendarId: string;
  label: string;
  daysOfWeek: number[]; // 0=Sunday .. 6=Saturday
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  excludedDates: string[]; // YYYY-MM-DD
  addedDates: string[]; // YYYY-MM-DD
}

export interface TripStop {
  tripId: string;
  stopId: string;
  stopSequence: number;
  scheduledArrival: string | null; // HH:mm
  scheduledDeparture: string | null; // HH:mm
  dayOffset: number; // 0 for same service date, 1 for next day
  timingReliable: boolean;
}

export interface TripStopWithMeta extends TripStop {
  stop: StopLocation;
}

export interface BusTrip {
  tripId: string;
  routeId: string;
  calendarId: string;
  headsign: string;
  departureTime: string; // HH:mm
  arrivalTime: string; // HH:mm
  crossesMidnight: boolean;
  sourceId: string;
  updatedAt: string;
  isActive: boolean;
  conflictingSourceNote?: string | null;
}

export interface AuditEntry {
  auditId: string;
  entityType: "route" | "stop" | "trip" | "source" | "report";
  entityId: string;
  action: "create" | "update" | "deactivate" | "activate" | "delete";
  editor: string;
  sourceId: string;
  summary: string;
  beforeJson: string | null;
  afterJson: string | null;
  createdAt: string;
}

export type BusReportCategory =
  | "bus_not_coming"
  | "wrong_bus_number"
  | "wrong_route_or_stop"
  | "wrong_timing"
  | "new_bus_route";

export type BusReportStatus = "pending" | "updated" | "wrong" | "deleted";

export interface BusReport {
  reportId: string;
  category: BusReportCategory;
  district: string;
  routeId?: string | null;
  tripId?: string | null;
  busNumber?: string | null;
  originName?: string | null;
  destinationName?: string | null;
  stopsText?: string | null;
  expectedTime?: string | null;
  reporterName: string;
  reporterNote: string;
  status: BusReportStatus;
  adminNote?: string | null;
  adminUser?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusReportInput {
  category: BusReportCategory;
  district: string;
  routeId?: string;
  tripId?: string;
  busNumber?: string;
  originName?: string;
  destinationName?: string;
  stopsText?: string;
  expectedTime?: string;
  reporterName?: string;
  reporterNote: string;
}

export interface LocationMatchResult {
  query: string;
  matches: StopLocation[];
  ambiguous: boolean;
  exactMatch: StopLocation | null;
}

export interface ReliabilityAssessment {
  state: InformationState;
  source: SourceRecord;
  isOutdated: boolean;
  ageHours: number;
  thresholdHours: number;
  reasons: string[];
  conflictDisclosure: string | null;
}

export interface SearchServiceMatch {
  trip: BusTrip;
  route: BusRoute;
  calendar: ServiceCalendar;
  originStop: TripStopWithMeta;
  destinationStop: TripStopWithMeta;
  serviceDate: string;
  reliability: ReliabilityAssessment;
  stopCountBetween: number;
  hasIncompleteIntermediateTimings: boolean;
}

export interface TransferJourneyMatch {
  transferId: string;
  transferStop: StopLocation;
  layoverMinutes: number;
  totalDurationMinutes: number;
  leg1: SearchServiceMatch;
  leg2: SearchServiceMatch;
  leg1Stops: TripStopWithMeta[];
  leg2Stops: TripStopWithMeta[];
  instructions: CommuterInstructionStep[];
}

export interface RouteSearchResponse {
  status: "success" | "ambiguous_location" | "no_matching_location" | "no_matching_route" | "no_scheduled_trip" | "validation_error";
  message: string;
  originResolved: StopLocation | null;
  destinationResolved: StopLocation | null;
  originCandidates: StopLocation[];
  destinationCandidates: StopLocation[];
  travelDate: string;
  referenceTime: string;
  matches: SearchServiceMatch[];
  transferMatches?: TransferJourneyMatch[];
}

export type JourneyPhase =
  | "not_departed"
  | "in_progress"
  | "completed_scheduled"
  | "unavailable";

export interface EstimatedProgress {
  state: InformationState;
  phase: JourneyPhase;
  percentComplete: number | null; // 0-100 only when Estimated
  currentSegment: {
    fromStop: TripStopWithMeta;
    toStop: TripStopWithMeta;
    segmentPercent: number;
  } | null;
  lastPassedStop: TripStopWithMeta | null;
  nextExpectedStop: TripStopWithMeta | null;
  explanation: string;
  limitations: string[];
}

export interface BoardingStopArrival {
  stop: TripStopWithMeta;
  state: InformationState;
  scheduledTime: string | null; // HH:mm
  scheduledDateTimeIso: string | null;
  estimatedMinutesRemaining: number | null;
  isPastScheduled: boolean;
  explanation: string;
  canBoard: boolean;
  validationError: string | null;
}

export interface TripDetailResponse {
  trip: BusTrip;
  route: BusRoute;
  calendar: ServiceCalendar;
  serviceDate: string;
  referenceTime: string;
  stops: TripStopWithMeta[];
  reliability: ReliabilityAssessment;
  progress: EstimatedProgress;
  boardingArrival: BoardingStopArrival | null;
  scheduleValidationErrors: string[];
  instructions?: CommuterInstructionStep[];
  feederInfo?: {
    feederRouteCode: string;
    feederTripId: string;
    boardingStop: StopLocation;
    transferStop: StopLocation;
    departureTime: string;
    arrivalTime: string;
    stops: TripStopWithMeta[];
  } | null;
}

export interface NearbyStopSummary {
  stop: StopLocation;
  distanceMeters: number;
  walkMinutes: number;
  routeCodes: string[];
}

export interface NearbyBusItem {
  tripId: string;
  routeId: string;
  routeCode: string;
  routeName: string;
  operator: string;
  serviceType: string;
  headsign: string;
  nearestStop: StopLocation;
  stopDistanceMeters: number;
  walkMinutes: number;
  scheduledTimeAtStop: string;
  minutesUntilArrival: number;
  state: InformationState;
  phase: JourneyPhase;
  estimatedBusLat: number | null;
  estimatedBusLng: number | null;
  busDistanceKm: number | null;
  progressText: string;
  sourceName: string;
}

export interface NearbyDiscoveryResponse {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  referenceTime: string;
  serviceDate: string;
  nearbyStops: NearbyStopSummary[];
  nearbyBuses: NearbyBusItem[];
}

export interface CommuterInstructionStep {
  stepNumber: number;
  kind: "walk" | "board" | "ride" | "alight" | "warning";
  title: string;
  detail: string;
  timeLabel?: string;
  badge?: InformationState | string;
}
