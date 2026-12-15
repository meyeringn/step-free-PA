// Step-Free PA: the agencies and feeds the weekly check reads.
//
// Scope: Pennsylvania public transit agencies that report to the National
// Transit Database (NTD) and publish a GTFS Schedule feed. Names, NTD IDs,
// websites and feed addresses come from Transitland Atlas (CC BY 4.0), an open
// registry of transit feeds: https://github.com/transitland/transitland-atlas
// Each agency's `atlas` link is the registry record it came from.
//
// Routine changes go here and nowhere else: a new agency, a moved feed URL.
// The numbers on the page are not typed in by hand. scripts/check-feeds.js
// downloads each feed every week and writes js/scorecard-data.js.

(function (root) {
  'use strict';

  var ATLAS = 'https://github.com/transitland/transitland-atlas/blob/main/feeds/';

  var DATA = {
    version: '1.0.0',
    siteUrl: 'https://meyeringn.github.io/step-free-PA/',
    repoUrl: 'https://github.com/meyeringn/step-free-PA',
    // The date this list of agencies and feed addresses was last checked
    // against Transitland Atlas.
    listVerified: '2026-12-15',

    sources: {
      atlas: { name: 'Transitland Atlas', url: 'https://github.com/transitland/transitland-atlas', license: 'CC BY 4.0' },
      gtfs: { name: 'GTFS Schedule reference', url: 'https://gtfs.org/documentation/schedule/reference/' },
      gtfsAccess: { name: 'GTFS: Pathways and physical accessibility', url: 'https://gtfs.org/schedule/examples/pathways/' },
      ntdGtfs: { name: 'FTA: General Transit Feed Specification Weblinks', url: 'https://catalog.data.gov/dataset/general-transit-feed-specification-weblinks' },
      counties: { name: 'U.S. Census Bureau cartographic boundary files, counties, 2017 edition (via us-atlas)', url: 'https://github.com/topojson/us-atlas' },
    },

    // id: stable key used in links and data files. Never reuse an id.
    // feeds: one or more GTFS Schedule feeds. `inner` names a ZIP inside the ZIP.
    agencies: [
      { id: 'amtran', name: 'Altoona Metro Transit', ntd: '30011', website: 'https://www.amtran.org/', atlas: ATLAS + 'amtran.org.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://amtran.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'ata', name: 'Area Transit Authority', ntd: '30196', website: 'http://rideata.com/', atlas: ATLAS + 'rideata.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://rideata.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'bcta', name: 'Beaver County Transit Authority', ntd: '30023', website: null, atlas: ATLAS + 'gt.bcta.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://bcta.rideralerts.com/infopoint/gtfs-zip.ashx' }] },
      { id: 'barta', name: 'Berks Area Regional Transportation Authority', ntd: '30024', website: 'https://www.bartabus.com', atlas: ATLAS + 'bartabus.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://busfinder.bartabus.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'butler', name: 'Butler Transit Authority', ntd: '30141', website: 'https://www.butlertransitauthority.com', atlas: ATLAS + 'butlertransitauthority.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://butlerivl.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'camtran', name: 'Cambria County Transit Authority', ntd: '30012', website: 'https://www.camtranbus.com/', atlas: ATLAS + 'camtranbus.com.dmfr.json',
        feeds: [
          { id: 'bus', url: 'https://live.camtranbus.com/InfoPoint/gtfs-zip.ashx' },
          { id: 'inclined-plane', url: 'https://rapid.nationalrtap.org/GTFSFileManagement/UserUploadFiles/13064/_IP_GTFS.zip' },
        ] },
      { id: 'capital-area', name: 'Capital Area Transit', ntd: '30014', website: 'https://www.cattransit.com', atlas: ATLAS + 'findmycatbus.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://cat.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'cata-centre', name: 'Centre County Transit Authority', ntd: '30054', website: 'https://www.catabus.com', atlas: ATLAS + 'catabus.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://catabus.com/wp-content/uploads/google_transit.zip' }] },
      { id: 'colts', name: 'County of Lackawanna Transit System', ntd: '30025', website: 'https://coltsbus.com/', atlas: ATLAS + 'coltsbus.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://coltsivl.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'cata-crawford', name: 'Crawford Area Transportation Authority', ntd: '30185', website: 'https://catabus.org', atlas: ATLAS + 'catabus.org.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://catabus.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'best', name: 'Endless Mountains Transportation Authority', ntd: '30170', website: 'https://gobesttransit.com/', atlas: ATLAS + 'gobesttransit.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://best.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'emta', name: 'Erie Metropolitan Transit Authority', ntd: '30013', website: 'http://www.ride-the-e.com/', atlas: ATLAS + 'availtec.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://emta.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'fact', name: 'Fayette Area Coordinated Transportation', ntd: '30087', website: 'https://www.factbus.com/', atlas: ATLAS + 'factbus.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://fact.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'freedom', name: 'Freedom Transit', ntd: '30111', website: null, atlas: ATLAS + 'freedom.rideralerts.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://freedom.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'hazleton', name: 'Hazleton Public Transit', ntd: '30093', website: 'https://www.ridehpt.com/', atlas: ATLAS + 'ridehpt.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://realtimehpts.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'indigo', name: 'Indiana County Transit Authority', ntd: '30177', website: 'https://www.indigobus.com/', atlas: ATLAS + 'indigobus.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://indigobus.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'lebanon', name: 'Lebanon Transit', ntd: '30095', website: 'https://lebanontransit.org/', atlas: ATLAS + 'lebanontransit.org.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://realtime.lebanontransit.org/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'lanta', name: 'Lehigh and Northampton Transportation Authority', ntd: '30010', website: 'https://www.lantabus.com/', atlas: ATLAS + 'realtimelanta.availtec.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://realtimelanta.availtec.com/InfoPoint/GTFS-Zip.ashx' }] },
      { id: 'lats', name: 'Lower Anthracite Transit System', ntd: '30116', website: 'https://www.loweranthracitetransit.com/', atlas: ATLAS + 'loweranthracitetransit.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://lats.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'lcta', name: 'Luzerne County Transportation Authority', ntd: '30015', website: 'https://www.lctabus.com/', atlas: ATLAS + 'lctabus.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://realtimelctabus.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'mid-county', name: 'Mid-County Transit Authority', ntd: '30194', website: null, atlas: ATLAS + 'tact.rideralerts.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://tact.rideralerts.com/infopoint/gtfs-zip.ashx' }] },
      { id: 'mmvta', name: 'Mid Mon Valley Transit Authority', ntd: '30061', website: 'https://mmvta.com/', atlas: ATLAS + 'mmvta.rideralerts.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://mmvta.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'mcta', name: 'Monroe County Transit Authority', ntd: '30137', website: 'https://www.gomcta.com', atlas: ATLAS + 'gomcta.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://ponytracker.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'new-castle', name: 'New Castle Area Transit Authority', ntd: '30151', website: 'https://newcastletransit.org/', atlas: ATLAS + 'newcastletransit.org.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://ncata.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'prt', name: 'Pittsburgh Regional Transit', ntd: '30022', website: 'https://www.rideprt.org/', atlas: ATLAS + 'portauthority.org.dmfr.json',
        feeds: [{ id: 'all', url: 'https://www.rideprt.org/developerresources/GTFS.zip' }] },
      { id: 'part', name: 'Pottstown Area Rapid Transit', ntd: '30077', website: 'https://pottstownarearapidtransit.com/', atlas: ATLAS + 'pottstownarearapidtransit.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://part.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'rabbittransit', name: 'rabbittransit', ntd: '30027', website: 'https://www.rabbittransit.org', atlas: ATLAS + 'rabbittransit.org.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://realtime.rabbittransit.org/InfoPoint/GTFS-Zip.ashx' }] },
      { id: 'rrta', name: 'Red Rose Transit Authority', ntd: '30018', website: 'https://www.redrosetransit.com/', atlas: ATLAS + 'redrosetransit.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://busfinder.redrosetransit.com/Infopoint/gtfs-zip.ashx' }] },
      { id: 'rvta', name: 'River Valley Transit Authority', ntd: '30026', website: 'https://www.ridervt.com/', atlas: ATLAS + 'ridervt.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://my.ridervt.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'sts', name: 'Schuylkill Transportation System', ntd: '30127', website: 'https://go-sts.com/', atlas: ATLAS + 'go-sts.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://sts.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'svss', name: 'Shenango Valley Shuttle Service', ntd: '30055', website: 'http://www.mcrcog.com/svss.php', atlas: ATLAS + 'mcrcog.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://svss.availtec.com/InfoPoint/gtfs-zip.ashx' }] },
      { id: 'septa', name: 'Southeastern Pennsylvania Transportation Authority', ntd: '30019', website: 'https://www.septa.org/', atlas: ATLAS + 'septa.org.dmfr.json',
        feeds: [
          { id: 'bus', url: 'https://github.com/septadev/GTFS/releases/latest/download/gtfs_public.zip', inner: 'google_bus.zip' },
          { id: 'rail', url: 'https://github.com/septadev/GTFS/releases/latest/download/gtfs_public.zip', inner: 'google_rail.zip' },
        ] },
      { id: 'wcta', name: 'Westmoreland County Transit Authority', ntd: '30044', website: 'https://www.westmorelandtransit.com/', atlas: ATLAS + 'wcta.rideralerts.com.dmfr.json',
        feeds: [{ id: 'bus', url: 'https://wcta.rideralerts.com/InfoPoint/gtfs-zip.ashx' }] },
    ],
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  else root.STEPFREE_FEEDS = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
