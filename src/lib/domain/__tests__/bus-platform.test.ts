import { describe, expect, it } from "vitest";
import { BusDatabase } from "@/lib/db";
import {
  createRouteAdmin,
  createStopAdmin,
  setRouteActiveAdmin,
  upsertTripWithScheduleAdmin,
} from "@/lib/domain/admin";
import { getTripDetail } from "@/lib/domain/estimation";
import { buildCommuterInstructions, discoverNearbyBuses, haversineDistanceKm } from "@/lib/domain/nearby";
import { quickCreateBusServiceAdmin, quickUpdateBusServiceAdmin } from "@/lib/domain/quick-bus";
import { searchRoutesAndServices } from "@/lib/domain/schedule";
import { findBestFeederBusForTrip } from "@/lib/domain/transfers";
import { toTamilPlaceText } from "@/lib/tamil-translit";

function createTestDb(now = new Date("2026-11-30T11:15:00+05:30")) {
  return new BusDatabase(":memory:", now);
}

describe("Regional Bus Intelligence Platform MVP Domain Suite", () => {
  it("FR-01: validates missing, identical, unknown, ambiguous, and reverse-direction searches", () => {
    const now = new Date("2026-11-30T11:15:00+05:30");
    const db = createTestDb(now);

    const missing = searchRoutesAndServices(db, {
      originQuery: "",
      destinationQuery: "Ongole",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(missing.status).toBe("validation_error");

    const identical = searchRoutesAndServices(db, {
      originQuery: "Nellore Central Bus Station",
      destinationQuery: "Nellore Central Bus Station",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(identical.status).toBe("validation_error");

    const unknown = searchRoutesAndServices(db, {
      originQuery: "Atlantis",
      destinationQuery: "Ongole",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(unknown.status).toBe("no_matching_location");

    const ambiguous = searchRoutesAndServices(db, {
      originQuery: "Gandhi Chowk",
      destinationQuery: "Ongole",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(ambiguous.status).toBe("ambiguous_location");
    expect(ambiguous.originCandidates.length).toBe(2);

    // Reverse direction: Ongole -> Nellore must match RTE-104S, not RTE-104N
    const reverse = searchRoutesAndServices(db, {
      originQuery: "Ongole Central Depot",
      destinationQuery: "Nellore Central Bus Station",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(reverse.status).toBe("success");
    expect(reverse.matches.every((m) => m.route.routeId === "RTE-104S")).toBe(
      true
    );

    // Kandukur -> Nellore has no route in that reverse direction
    const noReverse = searchRoutesAndServices(db, {
      originQuery: "Kandukur Bus Depot",
      destinationQuery: "Nellore Central Bus Station",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(noReverse.status).toBe("no_matching_route");
  });

  it("FR-02 & FR-03: filters trips by service calendar and excludes inactive routes", () => {
    const monday = new Date("2026-11-30T09:00:00+05:30");
    const db = createTestDb(monday);

    // Monday: weekday-only TRP-208E-1000 operates; weekend-only TRP-405W-0930 does not
    const weekdayKdk = searchRoutesAndServices(db, {
      originQuery: "STP-NLR-CEN",
      destinationQuery: "STP-KDK-BS",
      travelDate: "2026-11-30",
      referenceNow: monday,
    });
    expect(weekdayKdk.status).toBe("success");
    expect(weekdayKdk.matches.map((m) => m.trip.tripId)).toContain(
      "TRP-208E-1000"
    );

    const weekdayWeekendOnly = searchRoutesAndServices(db, {
      originQuery: "STP-GDR-BS",
      destinationQuery: "STP-NLR-CEN",
      travelDate: "2026-11-30",
      referenceNow: monday,
    });
    expect(weekdayWeekendOnly.status).toBe("success");
    expect(weekdayWeekendOnly.matches.map((m) => m.trip.tripId)).not.toContain(
      "TRP-405W-0930"
    );

    // Date outside active service calendar returns no_scheduled_trip
    const outOfRange = searchRoutesAndServices(db, {
      originQuery: "STP-GDR-BS",
      destinationQuery: "STP-NLR-CEN",
      travelDate: "2025-12-25",
      referenceNow: monday,
    });
    expect(outOfRange.status).toBe("no_scheduled_trip");

    // Saturday 2026-12-05: weekend-only TRP-405W-0930 operates
    const saturday = new Date("2026-12-05T09:00:00+05:30");
    const weekendMatch = searchRoutesAndServices(db, {
      originQuery: "STP-GDR-BS",
      destinationQuery: "STP-NLR-CEN",
      travelDate: "2026-12-05",
      referenceNow: saturday,
    });
    expect(weekendMatch.status).toBe("success");
    const weekendTrip = weekendMatch.matches.find(
      (m) => m.trip.tripId === "TRP-405W-0930"
    );
    expect(weekendTrip).toBeDefined();
    expect(weekendTrip!.reliability.isOutdated).toBe(true);

    // Inactive route RTE-999X must never appear
    const activeNlrKvl = searchRoutesAndServices(db, {
      originQuery: "STP-NLR-CEN",
      destinationQuery: "STP-KVL-BS",
      travelDate: "2026-11-30",
      referenceNow: monday,
    });
    expect(
      activeNlrKvl.matches.some((m) => m.route.routeId === "RTE-999X")
    ).toBe(false);
  });

  it("FR-04, FR-06, FR-07: computes schedule-based Estimated progress, pre-departure Scheduled, and past unconfirmed Unavailable", () => {
    // 11:15 is midpoint between Gandhi Chowk (Nellore) 10:45 and Kavali Bus Stand 11:45 on TRP-104N-1030
    const midNow = new Date("2026-11-30T11:15:00+05:30");
    const db = createTestDb(midNow);

    const detail = getTripDetail(db, {
      tripId: "TRP-104N-1030",
      serviceDate: "2026-11-30",
      referenceNow: midNow,
      boardingStopId: "STP-KVL-BS",
      destinationStopId: "STP-OGL-CEN",
    });

    expect(detail).not.toBeNull();
    expect(detail!.progress.state).toBe("Estimated");
    expect(detail!.progress.phase).toBe("in_progress");
    expect(detail!.progress.currentSegment?.fromStop.stopId).toBe("STP-NLR-GC");
    expect(detail!.progress.currentSegment?.toStop.stopId).toBe("STP-KVL-BS");
    expect(detail!.progress.currentSegment?.segmentPercent).toBe(50);
    expect(detail!.boardingArrival?.state).toBe("Estimated");
    expect(detail!.boardingArrival?.estimatedMinutesRemaining).toBe(30);

    // Boarding stop after destination must be rejected
    const invalidBoard = getTripDetail(db, {
      tripId: "TRP-104N-1030",
      serviceDate: "2026-11-30",
      referenceNow: midNow,
      boardingStopId: "STP-OGL-CEN",
      destinationStopId: "STP-KVL-BS",
    });
    expect(invalidBoard?.boardingArrival?.canBoard).toBe(false);
    expect(invalidBoard?.boardingArrival?.validationError).toBeTruthy();

    // Pre-departure trip (15:30) at 11:15 -> Scheduled, with conflict disclosure
    const preDep = getTripDetail(db, {
      tripId: "TRP-104N-1530",
      serviceDate: "2026-11-30",
      referenceNow: midNow,
      boardingStopId: "STP-KVL-BS",
    });
    expect(preDep?.progress.state).toBe("Scheduled");
    expect(preDep?.progress.phase).toBe("not_departed");
    expect(preDep?.boardingArrival?.state).toBe("Scheduled");
    expect(preDep?.reliability.conflictDisclosure).toContain("15:30");

    // Past trip (06:30 -> 09:30) at 11:15 -> past arrival unconfirmed
    const pastTrip = getTripDetail(db, {
      tripId: "TRP-104N-0630",
      serviceDate: "2026-11-30",
      referenceNow: midNow,
      boardingStopId: "STP-KVL-BS",
    });
    expect(pastTrip?.progress.phase).toBe("completed_scheduled");
    expect(pastTrip?.boardingArrival?.isPastScheduled).toBe(true);
    expect(pastTrip?.boardingArrival?.state).toBe("Unavailable");
    expect(pastTrip?.boardingArrival?.estimatedMinutesRemaining).toBeNull();
  });

  it("FR-05 & 1.10: handles midnight-crossing trips accurately across day boundaries", () => {
    const seedNow = new Date("2026-11-30T11:15:00+05:30");
    const db = createTestDb(seedNow);

    // Check at 00:31 on Dec 1 for service date 2026-11-30 (between GDR-GC 00:07 and NLR-CEN 00:55)
    const afterMidnight = new Date("2026-12-01T00:31:00+05:30");
    const detail = getTripDetail(db, {
      tripId: "TRP-312N-2230",
      serviceDate: "2026-11-30",
      referenceNow: afterMidnight,
      boardingStopId: "STP-NLR-CEN",
      destinationStopId: "STP-OGL-CEN",
    });

    expect(detail?.progress.state).toBe("Estimated");
    expect(detail?.progress.currentSegment?.fromStop.stopId).toBe("STP-GDR-GC");
    expect(detail?.progress.currentSegment?.toStop.stopId).toBe("STP-NLR-CEN");
    expect(detail?.boardingArrival?.state).toBe("Estimated");
    expect(detail?.boardingArrival?.estimatedMinutesRemaining).toBe(24);
  });

  it("FR-08 & FR-09: refuses to fabricate missing intermediate timings and marks outdated sources", () => {
    const midNow = new Date("2026-11-30T11:00:00+05:30");
    const db = createTestDb(midNow);

    // TRP-208E-1000 lacks timing at Kavali NH-16 Bypass (between 10:00 and 12:10)
    const incomplete = getTripDetail(db, {
      tripId: "TRP-208E-1000",
      serviceDate: "2026-11-30",
      referenceNow: midNow,
      boardingStopId: "STP-KVL-BYP",
      destinationStopId: "STP-KDK-BS",
    });

    expect(incomplete?.progress.state).toBe("Scheduled");
    expect(incomplete?.progress.percentComplete).toBeNull();
    expect(incomplete?.boardingArrival?.state).toBe("Unavailable");
    expect(incomplete?.boardingArrival?.scheduledTime).toBeNull();

    // Outdated source (Saturday 2026-12-05 10:00 -> >140h old > 48h threshold)
    const satNow = new Date("2026-12-05T10:00:00+05:30");
    const outdated = getTripDetail(db, {
      tripId: "TRP-405W-0930",
      serviceDate: "2026-12-05",
      referenceNow: satNow,
      boardingStopId: "STP-NLR-GC",
    });
    expect(outdated?.reliability.state).toBe("Outdated");
    expect(outdated?.progress.state).toBe("Outdated");
    expect(outdated?.boardingArrival?.state).toBe("Outdated");
  });

  it("FR-10: validates admin route/stop/trip changes, blocks invalid schedules, and preserves audit history", () => {
    const now = new Date("2026-11-30T11:15:00+05:30");
    const db = createTestDb(now);

    const dupStop = createStopAdmin(db, {
      stopId: "STP-NLR-CEN",
      name: "Duplicate",
      town: "Nellore",
      district: "Nellore",
      aliases: [],
      editor: "Tester",
      sourceId: "SRC-RTC-OFFICIAL",
    });
    expect(dupStop.ok).toBe(false);

    const newRoute = createRouteAdmin(db, {
      routeId: "RTE-555",
      routeCode: "555",
      name: "Gudur - Kavali Direct",
      operator: "APSRTC",
      serviceType: "Express",
      directionLabel: "Northbound",
      sourceId: "SRC-RTC-OFFICIAL",
      editor: "Admin A",
    });
    expect(newRoute.ok).toBe(true);

    // Invalid non-monotonic schedule must be rejected
    const badTrip = upsertTripWithScheduleAdmin(
      db,
      {
        tripId: "TRP-555-BAD",
        routeId: "RTE-555",
        calendarId: "CAL-DAILY",
        headsign: "Kavali",
        sourceId: "SRC-RTC-OFFICIAL",
        editor: "Admin A",
        stops: [
          {
            stopId: "STP-GDR-BS",
            stopSequence: 1,
            scheduledArrival: "10:00",
            scheduledDeparture: "10:00",
            dayOffset: 0,
            timingReliable: true,
          },
          {
            stopId: "STP-KVL-BS",
            stopSequence: 2,
            scheduledArrival: "09:30",
            scheduledDeparture: "09:30",
            dayOffset: 0,
            timingReliable: true,
          },
        ],
      },
      "create"
    );
    expect(badTrip.ok).toBe(false);
    expect(badTrip.errors.some((e) => e.includes("earlier"))).toBe(true);

    // Valid trip creation + route deactivation removes it from search and logs audits
    const goodTrip = upsertTripWithScheduleAdmin(
      db,
      {
        tripId: "TRP-555-0800",
        routeId: "RTE-555",
        calendarId: "CAL-DAILY",
        headsign: "Kavali",
        sourceId: "SRC-RTC-OFFICIAL",
        editor: "Admin A",
        stops: [
          {
            stopId: "STP-GDR-BS",
            stopSequence: 1,
            scheduledArrival: "08:00",
            scheduledDeparture: "08:00",
            dayOffset: 0,
            timingReliable: true,
          },
          {
            stopId: "STP-KVL-BS",
            stopSequence: 2,
            scheduledArrival: "10:15",
            scheduledDeparture: "10:15",
            dayOffset: 0,
            timingReliable: true,
          },
        ],
      },
      "create"
    );
    expect(goodTrip.ok).toBe(true);

    const deactivate = setRouteActiveAdmin(db, {
      routeId: "RTE-555",
      isActive: false,
      editor: "Admin A",
      sourceId: "SRC-RTC-OFFICIAL",
      reason: "Temporary suspension",
    });
    expect(deactivate.ok).toBe(true);

    const searchAfterDeactivate = searchRoutesAndServices(db, {
      originQuery: "STP-GDR-BS",
      destinationQuery: "STP-KVL-BS",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(
      searchAfterDeactivate.matches.some((m) => m.route.routeId === "RTE-555")
    ).toBe(false);

    const audits = db.getAudits(20);
    expect(audits.some((a) => a.entityId === "RTE-555" && a.action === "deactivate")).toBe(
      true
    );
  });

  it("Spatial 5 km discovery and Chennai One/Chalo step-by-step commuter instructions", () => {
    const now = new Date("2026-11-30T11:15:00+05:30");
    const db = createTestDb(now);

    // Assign coordinates to stops in test DB
    db.db
      .prepare("UPDATE stops SET lat = ?, lng = ? WHERE stop_id = ?")
      .run(13.0827, 80.2707, "STP-NLR-CEN");
    db.db
      .prepare("UPDATE stops SET lat = ?, lng = ? WHERE stop_id = ?")
      .run(13.087, 80.275, "STP-NLR-GC");
    db.db
      .prepare("UPDATE stops SET lat = ?, lng = ? WHERE stop_id = ?")
      .run(13.5, 80.0, "STP-KVL-BS");

    // Distance between 13.0827, 80.2707 and 13.087, 80.275 is ~0.66 km (< 5 km)
    expect(haversineDistanceKm(13.0827, 80.2707, 13.087, 80.275)).toBeLessThan(1);

    const nearby = discoverNearbyBuses(db, {
      lat: 13.083,
      lng: 80.271,
      radiusKm: 5,
      serviceDate: "2026-11-30",
      referenceNow: new Date("2026-11-30T10:25:00+05:30"),
    });

    expect(nearby.nearbyStops.map((s) => s.stop.stopId)).toContain("STP-NLR-CEN");
    expect(nearby.nearbyStops.map((s) => s.stop.stopId)).not.toContain("STP-KVL-BS");
    expect(nearby.nearbyBuses.some((b) => b.tripId === "TRP-104N-1030")).toBe(true);

    const detail = getTripDetail(db, {
      tripId: "TRP-104N-1030",
      serviceDate: "2026-11-30",
      referenceNow: now,
      boardingStopId: "STP-NLR-GC",
      destinationStopId: "STP-OGL-CEN",
    });
    expect(detail).not.toBeNull();
    const steps = buildCommuterInstructions({
      detail: detail!,
      boardingStopId: "STP-NLR-GC",
      destinationStopId: "STP-OGL-CEN",
      userLat: 13.083,
      userLng: 80.271,
    });
    expect(steps.map((s) => s.kind)).toEqual(["walk", "board", "ride", "alight"]);
  });

  it("Commuter reporting lifecycle, quick bus creation, and permanent backend deletion", () => {
    const now = new Date("2026-11-30T08:00:00+05:30");
    const db = createTestDb(now);

    // 1. Passenger submits a new bus suggestion report
    const report = db.createBusReport({
      category: "new_bus_route",
      district: "Tiruppur",
      busNumber: "P15",
      originName: "Perumanallur",
      destinationName: "Tiruppur Old Stand",
      stopsText: "Pandian Nagar, Pooluvapatti",
      expectedTime: "09:15, 14:30",
      reporterName: "Karthik",
      reporterNote: "Direct town bus via Pandian Nagar",
    });
    expect(report.status).toBe("pending");
    expect(db.listBusReports("pending").length).toBeGreaterThanOrEqual(1);

    // 2. Admin approves via quickCreateBusServiceAdmin and marks report updated
    const quick = quickCreateBusServiceAdmin(db, {
      routeCode: "P15",
      district: "Tiruppur",
      operator: "TNSTC (Tiruppur)",
      serviceType: "Ordinary",
      originName: "Perumanallur",
      intermediateStopsText: "Pandian Nagar, Pooluvapatti",
      destinationName: "Tiruppur Old Stand",
      departureTimesText: "09:15, 14:30",
      minutesPerHop: 10,
      editor: "tnadmin",
    });
    expect(quick.ok).toBe(true);
    if (quick.ok) {
      expect(quick.trips.length).toBe(2);
      const updated = db.updateBusReportStatus(
        report.reportId,
        "updated",
        "Published P15 with intermediate stops",
        "tnadmin"
      );
      expect(updated?.status).toBe("updated");

      // Search from intermediate stop Pandian Nagar -> Tiruppur Old Stand should find P15
      const searchRes = searchRoutesAndServices(db, {
        originQuery: "Pandian Nagar",
        destinationQuery: "Tiruppur Old Stand",
        travelDate: "2026-11-30",
        referenceNow: now,
      });
      expect(searchRes.matches.some((m) => m.route.routeCode === "P15")).toBe(
        true
      );

      // Admin can permanently delete route
      expect(db.deleteRoutePermanent(quick.route.routeId, "tnadmin")).toBe(true);
      expect(db.getRouteById(quick.route.routeId)).toBeNull();
    }

    // Mark wrong and delete report
    const wrongRep = db.updateBusReportStatus(
      report.reportId,
      "wrong",
      "Duplicate entry",
      "tnadmin"
    );
    expect(wrongRep?.status).toBe("wrong");
    expect(db.deleteBusReportPermanent(report.reportId, "tnadmin")).toBe(true);
    expect(db.getBusReportById(report.reportId)).toBeNull();
  });

  it("Long-distance (> 2 km) reach guidance recommends Auto / Feeder and closest local stop", () => {
    const now = new Date("2026-11-30T11:15:00+05:30");
    const db = createTestDb(now);

    // Put STP-NLR-CEN ~350 m from user (local feeder), and boarding stop STP-NLR-GC ~3 km away
    db.db
      .prepare("UPDATE stops SET lat = ?, lng = ? WHERE stop_id = ?")
      .run(13.083, 80.272, "STP-NLR-CEN");
    db.db
      .prepare("UPDATE stops SET lat = ?, lng = ? WHERE stop_id = ?")
      .run(13.112, 80.275, "STP-NLR-GC");

    const detail = getTripDetail(db, {
      tripId: "TRP-104N-1030",
      serviceDate: "2026-11-30",
      referenceNow: now,
      boardingStopId: "STP-NLR-GC",
      destinationStopId: "STP-OGL-CEN",
    });
    expect(detail).not.toBeNull();
    const steps = buildCommuterInstructions({
      detail: detail!,
      boardingStopId: "STP-NLR-GC",
      destinationStopId: "STP-OGL-CEN",
      userLat: 13.083,
      userLng: 80.271,
      db,
    });
    expect(steps[0]?.kind).toBe("walk");
    expect(steps[0]?.badge).toBe("Auto / Feeder");
    expect(steps[0]?.detail).toContain("too far to walk");
    expect(steps[0]?.detail).toContain("Nearest stop to you right now");
  });

  it("Interlinks newly added feeder route with existing highway route (Kanakkampalayam -> Perumanallur -> Erode)", () => {
    const now = new Date("2026-11-30T08:45:00+05:30");
    const db = createTestDb(now);

    // 1. Existing highway bus: Perumanallur -> Erode Bus Stand (09:30 -> 10:30)
    const highway = quickCreateBusServiceAdmin(db, {
      routeCode: "E45",
      district: "Tiruppur",
      operator: "TNSTC (Tiruppur)",
      serviceType: "Express",
      originName: "Perumanallur",
      destinationName: "Erode Bus Stand",
      departureTimesText: "09:30",
      minutesPerHop: 60,
      editor: "tnadmin",
      stopCoordinates: {
        perumanallur: { lat: 11.215, lng: 77.358 },
        "erode bus stand": { lat: 11.341, lng: 77.7172 },
      },
    });
    expect(highway.ok).toBe(true);

    // 2. Newly added village feeder: Kanakkampalayam -> Perumanallur -> Tiruppur Old Stand (09:00 -> 09:15 -> 09:35)
    const feeder = quickCreateBusServiceAdmin(db, {
      routeCode: "K12",
      district: "Tiruppur",
      operator: "TNSTC (Tiruppur)",
      serviceType: "Ordinary",
      originName: "Kanakkampalayam",
      intermediateStopsText: "Perumanallur",
      destinationName: "Tiruppur Old Stand",
      departureTimesText: "09:00",
      minutesPerHop: 15,
      editor: "tnadmin",
      stopCoordinates: {
        kanakkampalayam: { lat: 11.168, lng: 77.338 },
        perumanallur: { lat: 11.215, lng: 77.358 },
        "tiruppur old stand": { lat: 11.1018, lng: 77.349 },
      },
    });
    expect(feeder.ok).toBe(true);

    // 3. Direct search Kanakkampalayam -> Erode should discover 2-leg transfer via Perumanallur
    const res = searchRoutesAndServices(db, {
      originQuery: "Kanakkampalayam",
      destinationQuery: "Erode Bus Stand",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(res.status).toBe("success");
    expect(res.transferMatches?.length).toBeGreaterThanOrEqual(1);
    const xfer = res.transferMatches![0];
    expect(xfer.leg1.route.routeCode).toBe("K12");
    expect(xfer.transferStop.name).toBe("Perumanallur");
    expect(xfer.leg2.route.routeCode).toBe("E45");

    // 4. Opening E45 directly while standing at Kanakkampalayam finds K12 as connecting feeder bus
    if (highway.ok) {
      const hTrip = highway.trips[0];
      const detail = getTripDetail(db, {
        tripId: hTrip.tripId,
        serviceDate: "2026-11-30",
        referenceNow: now,
      })!;
      const boardStop = detail.stops[0].stop;
      const feederInfo = findBestFeederBusForTrip(db, {
        userLat: 11.1685,
        userLng: 77.3382,
        boardStop,
        mainTripId: hTrip.tripId,
        mainBoardTime: "09:30",
        mainDayOffset: 0,
        serviceDate: "2026-11-30",
      });
      expect(feederInfo).not.toBeNull();
      expect(feederInfo!.feederRouteCode).toBe("K12");
      expect(feederInfo!.boardingStop.name).toBe("Kanakkampalayam");

      const steps = buildCommuterInstructions({
        detail,
        boardingStopId: boardStop.stopId,
        destinationStopId: detail.stops[1].stopId,
        userLat: 11.1685,
        userLng: 77.3382,
        db,
        feederInfo,
      });
      expect(steps.some((s) => s.title.includes("Feeder Bus K12"))).toBe(true);
    }
  });

  it("Admin quickUpdateBusServiceAdmin replaces wrong route code, stops, and timings and updates passenger search", () => {
    const now = new Date("2026-11-30T08:00:00+05:30");
    const db = createTestDb(now);

    const created = quickCreateBusServiceAdmin(db, {
      routeCode: "45A",
      district: "Tiruppur",
      operator: "TNSTC (Tiruppur)",
      serviceType: "Ordinary",
      originName: "Tiruppur New Bus Stand",
      intermediateStopsText: "Wrong Stop",
      destinationName: "Avinashi",
      departureTimesText: "09:00",
      minutesPerHop: 15,
      editor: "tnadmin",
      stopCoordinates: {
        "tiruppur new bus stand": { lat: 11.116, lng: 77.339 },
        "wrong stop": { lat: 11.45, lng: 77.85 },
        avinashi: { lat: 11.192, lng: 77.268 },
      },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const updated = quickUpdateBusServiceAdmin(db, {
      routeId: created.route.routeId,
      routeCode: "45B",
      district: "Tiruppur",
      operator: "TNSTC (Tiruppur)",
      serviceType: "Express",
      originName: "Tiruppur New Bus Stand",
      intermediateStopsText: "Kanakkampalayam",
      destinationName: "Avinashi",
      departureTimesText: "09:30, 14:15",
      minutesPerHop: 12,
      editor: "tnadmin",
      stopCoordinates: {
        "tiruppur new bus stand": { lat: 11.116, lng: 77.339 },
        kanakkampalayam: { lat: 11.168, lng: 77.338 },
        avinashi: { lat: 11.192, lng: 77.268 },
      },
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    expect(updated.route.routeCode).toBe("45B");
    expect(updated.route.serviceType).toBe("Express");
    expect(updated.trips.map((t) => t.departureTime)).toEqual(["09:30", "14:15"]);
    expect(updated.firstTripStops.map((s) => s.stop.name)).toEqual([
      "Tiruppur New Bus Stand",
      "Kanakkampalayam",
      "Avinashi",
    ]);

    const res = searchRoutesAndServices(db, {
      originQuery: "Tiruppur New Bus Stand",
      destinationQuery: "Kanakkampalayam",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(res.status).toBe("success");
    expect(res.matches.length).toBe(2);
    expect(res.matches.some((m) => m.route.routeCode === "45B")).toBe(true);
    expect(res.matches.some((m) => m.route.routeCode === "45A")).toBe(false);

    expect(db.getTrips(true).filter((t) => t.routeId === created.route.routeId).length).toBe(2);

    const oldRes = searchRoutesAndServices(db, {
      originQuery: "Wrong Stop",
      destinationQuery: "Avinashi",
      travelDate: "2026-11-30",
      referenceNow: now,
    });
    expect(oldRes.status).toBe("no_matching_route");
  });

  it("Transliterates English bus stops, landmarks, and suffixes into Tamil cleanly", () => {
    expect(toTamilPlaceText("Redhills Bus Terminus")).toBe("செங்குன்றம் பேருந்து முனையம்");
    expect(toTamilPlaceText("M.G.R. Central")).toBe("எம்.ஜி.ஆர். சென்ட்ரல்");
    expect(toTamilPlaceText("Island Ground")).toBe("தீவுத் திடல்");
    expect(toTamilPlaceText("Periyamedu")).toBe("பெரியமேடு");
    // Unknown rural village uses phonetic + Tamil suffix rules
    const rural = toTamilPlaceText("Sengappalayam");
    expect(rural).toMatch(/[\u0B80-\u0BFF]+பாளையம்$/);
  });
});
