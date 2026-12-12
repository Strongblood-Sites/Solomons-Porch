"use client";
import { EditableText, useSiteEditMode } from "../site-editor/SiteContent";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Building2, Church, Flag, MapPin, Search } from "lucide-react";
import InteractiveMap from "./InteractiveMap";
import DirectoryFeedback, { type FeedbackForm } from "./DirectoryFeedback";
import "./feedback.css";
import { formatChurchName } from "./nameFormatting";
import lwbChurchesRaw from "./lwb-churches.json";

// One object represents one church or office. In C++ terms this is similar to
// a struct; TypeScript checks that each record has the required fields.
type ChurchListing = {
  id?: number;
  name: string;
  city: string;
  state: string;
  zip: string;
  country?: string;
  address?: string;
  lat: number;
  lng: number;
  status: string;
  website: string;
  kind?: "church" | "office";
  pastor?: string;
  assistantPastor?: string;
  associateMinister?: string;
  contact?: string;
  phones?: string[];
  email?: string;
  services: string[];
  source?: string;
  sourceUrl?: string;
};
// Curated listings are maintained here so their details can be edited directly.
// Each object is one record, like a dictionary in a Python list or a C++ struct
// stored in a vector.
const churches: ChurchListing[] = [
  {
    name: "Solomon’s Porch",
    city: "Inland Northwest, USA",
    state: "",
    zip: "",
    lat: 47.658,
    lng: -117.426,
    status: "Known fellowship",
    website: "/",
    contact: "Call or text 208-920-0990 for location details",
    phones: ["208-920-0990"],
    services: ["Sunday · 11:00 AM PT", "Wednesday Tape Service · 6:30 PM PT"],
  },
  {
    name: "Grace Tabernacle",
    city: "Nampa",
    state: "Idaho",
    zip: "83651",
    address: "819 N Midland Blvd",
    lat: 43.581,
    lng: -116.59,
    status: "Known fellowship",
    website: "https://gracenampa.org/",
    pastor: "Paul Haylett",
    assistantPastor: "David Dienhart",
    services: ["Sunday · 10:30 AM MT", "Wednesday · 7:30 PM MT"],
  },
  {
    name: "Endtime Message Tabernacle",
    city: "Bellingham",
    state: "Washington",
    zip: "98225",
    address: "3605 Bennett Dr.",
    lat: 48.7830054,
    lng: -122.5193792,
    status: "Known fellowship",
    website: "https://www.emt.church/",
    pastor: "John Andes",
    phones: ["(360) 815-5025"],
    services: [
      "Sunday School · 9:45 AM PT",
      "Sunday · 10:30 AM & 5:00 PM PT",
      "Wednesday · 7:30 PM PT",
    ],
  },
  {
    name: "Cloverdale Bibleway",
    city: "Surrey",
    state: "British Columbia",
    country: "Canada",
    zip: "V3S 7P4",
    address: "18603 60th Ave",
    lat: 49.109,
    lng: -122.706,
    status: "Known fellowship",
    website: "https://bibleway.org/",
    pastor: "Tom Rae",
    phones: ["1-877-576-1337", "604-576-1337"],
    services: [],
  },
  {
    name: "Believers Christian Fellowship",
    city: "Lima",
    state: "Ohio",
    zip: "45801",
    country: "U.S.A.",
    address: "1695 Stewart Road",
    lat: 40.742,
    lng: -84.125,
    status: "Known fellowship",
    website: "https://www.bcfellowship.org/",
    pastor: "Chad Lamb",
    phones: ["(419) 221-0085"],
    email: "info@bcfellowship.org",
    services: ["Sunday · 10:30 AM ET", "Wednesday · 7:00 PM ET"],
  },
  {
    name: "Evening Light Fellowship",
    city: "Surprise",
    state: "Arizona",
    zip: "85374",
    country: "U.S.A.",
    address: "14795 W Mountain View Blvd",
    lat: 33.64,
    lng: -112.382,
    status: "Known fellowship",
    website: "https://elf.church/",
    pastor: "Ron Peterson",
    services: ["Sunday · 10:00 AM MT", "Wednesday · 7:30 PM MT"],
  },
  {
    name: "Bible Faith Assembly",
    city: "South Windsor",
    state: "Connecticut",
    zip: "06074",
    country: "U.S.A.",
    address: "354 Foster Rd",
    lat: 41.824,
    lng: -72.551,
    status: "Known fellowship",
    website: "https://www.biblefaithassembly.org/",
    pastor: "Craig Booher",
    phones: ["(419) 308-5317"],
    services: ["Sunday · 11:00 AM & 4:00 PM ET", "Wednesday · 7:00 PM ET"],
  },
  {
    name: "Works of Faith Assembly",
    city: "Waasis",
    state: "New Brunswick",
    zip: "E3B 8V8",
    country: "Canada",
    address: "962 Route 655 Hwy",
    lat: 45.883,
    lng: -66.586,
    status: "Self-identified listing",
    website: "https://worksoffaithassembly.ca/",
    phones: ["(506) 357-3778"],
    services: [],
  },
  {
    name: "Living Waters Tabernacle",
    city: "Napoleon",
    state: "Ohio",
    zip: "43545",
    country: "U.S.A.",
    address: "107 W Washington St",
    lat: 41.392,
    lng: -84.126,
    status: "Self-identified listing",
    website: "https://www.livingwaterstabernacle.net/",
    pastor: "Cameron Smith",
    phones: ["(567) 341-0465"],
    email: "Livingwaterstabernacle@yahoo.com",
    services: ["Sunday · 10:30 AM ET", "Wednesday · 7:00 PM ET"],
  },
  {
    name: "Literal Life Church",
    city: "Ottawa Lake",
    state: "Michigan",
    zip: "49267",
    country: "U.S.A.",
    address: "8314 Whiteford Center Road",
    lat: 41.773,
    lng: -83.738,
    status: "Self-identified listing",
    website: "https://www.literallife.church/",
    pastor: "Paul LaFontaine",
    email: "contact@literallife.church",
    services: ["Sunday · 11:00 AM ET", "Wednesday · 7:00 PM ET"],
  },
  {
    name: "Christian Fellowship Tabernacle",
    city: "Christiansburg",
    state: "Virginia",
    zip: "24073",
    country: "U.S.A.",
    address: "2068 Lynwood Dr",
    lat: 37.129,
    lng: -80.408,
    status: "Known fellowship",
    website: "https://www.cftab.org/our-church",
    pastor: "Steve Coffey",
    associateMinister: "Roy Akers",
    phones: ["(540) 239-4115"],
    email: "info@cftab.org",
    services: [],
  },
  {
    name: "Believers Sanctuary",
    city: "Macon",
    state: "Georgia",
    zip: "31216",
    country: "U.S.A.",
    address: "3875 Walden Road",
    lat: 32.745,
    lng: -83.695,
    status: "Self-identified listing",
    website: "https://www.believerssanctuary.com/about-us",
    phones: ["(478) 227-8190"],
    email: "thebelieverssanctuary@gmail.com",
    services: ["Sunday · 10:00 AM & 5:00 PM ET", "Wednesday · 7:00 PM ET"],
  },
  {
    name: "Weldon Christian Tabernacle",
    city: "Weldon",
    state: "Saskatchewan",
    zip: "S0J 3A0",
    country: "Canada",
    address: "Exact street address not publicly listed",
    lat: 53.009131,
    lng: -105.14801,
    status: "Self-identified listing",
    website: "https://weldonchristiantabernacle.org/",
    phones: ["(306) 887-2105"],
    email: "weldonct@gmail.com",
    services: ["Sunday · Morning & evening", "Wednesday · Evening"],
  },
  {
    name: "Christian Life Tabernacle",
    city: "Bedford",
    state: "Texas",
    zip: "76022",
    country: "U.S.A.",
    address: "1104 Central Dr",
    lat: 32.844,
    lng: -97.143,
    status: "Self-identified listing",
    website: "https://www.christianlifedfw.com/",
    pastor: "David McGeary",
    phones: ["(817) 267-5154"],
    services: ["Sunday · 10:00 AM & 5:00 PM CT", "Wednesday · 7:00 PM CT"],
  },
  {
    name: "End Time Message Believers",
    city: "Pakistan (general area)",
    state: "",
    zip: "",
    country: "Pakistan",
    address: "Exact meeting address not publicly listed",
    lat: 30.3753,
    lng: 69.3451,
    status: "Self-identified listing",
    website: "https://www.endtimemessage.net/",
    phones: ["WhatsApp: +44 7444 900137"],
    services: [],
  },
  {
    name: "Церковь «Его слушайте»",
    city: "Vilnius",
    state: "",
    zip: "03229",
    country: "Lithuania",
    address: "Panerių g. 39-414",
    lat: 54.675,
    lng: 25.255,
    status: "Known fellowship",
    website: "https://joklausykite.lt/",
    pastor: "Pavel Stepanenko",
    services: [
      "Tuesday · 6:30 PM (UTC/GMT +3)",
      "Wednesday · 6:30 PM (UTC/GMT +3)",
      "Sunday · 11:00 AM (UTC/GMT +3)",
    ],
  },
  {
    name: "Divine Love Tabernacle",
    city: "Arlington area",
    state: "Washington",
    zip: "",
    country: "U.S.A.",
    address: "Exact street address not publicly listed",
    lat: 48.1987,
    lng: -122.1251,
    status: "Known fellowship",
    website: "https://divinelovetabernacle.net/",
    services: [],
  },
  {
    name: "End Time Message Tabernacle",
    city: "Edmonton",
    state: "Alberta",
    zip: "T5R 1Z1",
    country: "Canada",
    address: "9200 156 Street",
    lat: 53.526,
    lng: -113.588,
    status: "Known fellowship",
    website: "https://www.etmtab.com/",
    pastor: "Ed Hammermeister",
    phones: ["(780) 489-1344"],
    email: "office@etmtab.com",
    services: [
      "Sunday School · 9:45 AM MT",
      "Sunday · 10:00 AM & 6:00 PM MT",
      "Wednesday · 7:30 PM MT",
    ],
  },
  {
    name: "Living Word Tabernacle",
    city: "Donnybrook",
    state: "Queensland",
    zip: "4510",
    country: "Australia",
    address: "Donnybrook Community Hall, 55 Alice Street",
    lat: -27.003539,
    lng: 153.069083,
    status: "Known fellowship",
    website: "https://livingwordtabernacle.org/",
    services: ["Sunday · 10:00 AM & 5:00 PM", "Wednesday · 7:00 PM"],
  },
  {
    name: "Sandpoint Bible Believers",
    city: "Sandpoint",
    state: "Idaho",
    zip: "83864",
    country: "U.S.A.",
    address: "1519 Baldy PK Rd",
    lat: 48.288295,
    lng: -116.566909,
    status: "Known fellowship",
    website:
      "https://www.google.com/maps/search/?api=1&query=1519+Baldy+Park+Rd+Sandpoint+ID+83864",
    contact: "Ror Lakewold",
    phones: ["(208) 610-2368"],
    services: [],
  },
  {
    name: "Hickory Bible Tabernacle",
    city: "Newton",
    state: "North Carolina",
    zip: "28658",
    country: "U.S.A.",
    address: "2751 Robinson Road",
    lat: 35.677476,
    lng: -81.302974,
    status: "Known fellowship",
    website: "https://hickorybibletabernacle.org/",
    services: ["Sunday · 11:00 AM ET", "Wednesday · 7:00 PM ET"],
  },
  {
    name: "Bible Believers of Louisville",
    city: "Jeffersonville",
    state: "Indiana",
    zip: "47130",
    country: "U.S.A.",
    address: "4712 New Middle Ct",
    lat: 38.333527,
    lng: -85.68077,
    status: "Known fellowship",
    website: "https://www.biblebelieversoflouisville.net/",
    services: [],
  },
  {
    "name": "Chiesa di Somma Lombardo",
    "city": "Somma Lombardo",
    "state": "Varese",
    "country": "Italy",
    "zip": "21019",
    "address": "Via G. Cardano, 9082",
    "lat": 45.6827,
    "lng": 8.7068,
    "status": "Third-party directory listing",
    "website": "https://www.gianfrancomior.org/",
    "contact": "Gianfranco Mior (confirm published street number before visiting)",
    "services": [
      "Sunday · 10:00 AM",
      "Midweek · In homes"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Comunità Cristiana Missaglia",
    "city": "Missaglia",
    "state": "Lecco",
    "country": "Italy",
    "zip": "23873",
    "address": "Via San Bartolomeo, 38",
    "lat": 45.7092,
    "lng": 9.336,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Antonio Covino",
    "phones": [
      "+39 349 221 8319"
    ],
    "services": [
      "Sunday · 10:00 AM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Gospel Tabernacle Milan",
    "city": "Milano",
    "state": "Milan",
    "country": "Italy",
    "zip": "20124",
    "address": "Via Benedetto Marcello, 83",
    "lat": 45.4654,
    "lng": 9.1859,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Benoit",
    "services": [
      "Sunday · 2:30 PM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Chiesa Messaggio Milano",
    "city": "Bresso",
    "state": "Milan",
    "country": "Italy",
    "zip": "20091",
    "address": "Via Don Carlo Gnocchi, 25",
    "lat": 45.5391,
    "lng": 9.1904,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Samuel Tankio",
    "services": [
      "Sunday · 10:00 AM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Tabernacolo del Messaggio della Fine del Tempo",
    "city": "San Martino Buon Albergo",
    "state": "Verona",
    "country": "Italy",
    "zip": "37036",
    "address": "Viale del Lavoro 17/A",
    "lat": 45.4232,
    "lng": 11.0943,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Michael",
    "phones": [
      "+39 345 231 5405"
    ],
    "services": [
      "Sunday · 9:30 AM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Chiesa Il Tabernacolo della Grande Aquila",
    "city": "Arquata Scrivia",
    "state": "Alessandria",
    "country": "Italy",
    "zip": "15061",
    "address": "Via Cavour 27",
    "lat": 44.6879,
    "lng": 8.8853,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Roberto Romeo",
    "phones": [
      "+39 366 525 0688"
    ],
    "services": [
      "Sunday · 10:00 AM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Il Messaggio di Dio",
    "city": "Mentana",
    "state": "Rome",
    "country": "Italy",
    "zip": "00013",
    "address": "Via della Mattonata, 17",
    "lat": 42.0324,
    "lng": 12.6424,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Antonio D'Aloisio",
    "services": [
      "Sunday · 10:00 AM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Chiesa Cristiana Maranatha",
    "city": "Randazzo",
    "state": "Catania",
    "country": "Italy",
    "zip": "95036",
    "address": "Piazza San Giorgio, 2",
    "lat": 37.8774,
    "lng": 14.9501,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Roberto Torre",
    "phones": [
      "+39 334 544 9664"
    ],
    "services": [
      "Last Sunday of the month · 5:00 PM",
      "Saturday · 5:00 PM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Missione Cristiana",
    "city": "Monreale",
    "state": "Palermo",
    "country": "Italy",
    "zip": "90046",
    "address": "Via Duca degli Abruzzi, 74",
    "lat": 38.0815,
    "lng": 13.289,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Pietro Casamento",
    "phones": [
      "+39 349 060 4230"
    ],
    "services": [
      "Sunday · 10:30 AM",
      "Wednesday · 6:00 PM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    "name": "Chiesa di Gesù Cristo",
    "city": "Palermo",
    "state": "Palermo",
    "country": "Italy",
    "zip": "90127",
    "address": "Piazza Durante, 19–20–21",
    "lat": 38.1157,
    "lng": 13.3613,
    "status": "Third-party directory listing",
    "website": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
    "contact": "Pietro Zanca",
    "phones": [
      "+39 346 688 4146"
    ],
    "services": [
      "Sunday · 10:30 AM",
      "Friday · 6:00 PM"
    ],
    "source": "Branham.it (approximate city-level map pin; confirm details before visiting)",
    "sourceUrl": "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view"
  },
  {
    name: "Tabernacolo di Roma",
    city: "Guidonia Montecelio",
    state: "Rome",
    zip: "00012",
    country: "Italy",
    address: "Via Maremmana Inferiore 408",
    lat: 41.995806,
    lng: 12.747683,
    status: "Self-identified listing",
    website: "https://www.tabernacolodiroma.com/",
    email: "contattaci@tabernacolodiroma.com",
    services: ["Sunday · 10:00 AM", "Thursday · 7:00 PM"],
    source: "Branham.it (additional directory reference)",
    sourceUrl: "https://www.branham.it/joomla/index.php?Itemid=156&id=162&option=com_content&task=view",
  },
  {
    name: "Bethel Tabernacle",
    city: "Beaufort",
    state: "South Carolina",
    zip: "29902",
    country: "U.S.A.",
    address: "2608 Mossy Oak Road",
    lat: 32.40022,
    lng: -80.694407,
    status: "Self-identified listing",
    website: "https://www.bethel-tab.com/",
    services: [],
  },
  {
    name: "Valley Christian Believers",
    city: "Monmouth",
    state: "Oregon",
    zip: "97361",
    country: "U.S.A.",
    address: "400 Broad St S",
    lat: 44.845323,
    lng: -123.233152,
    status: "Known fellowship",
    website: "https://valleychristianbelievers.wixsite.com/vcbwebsite",
    pastor: "Rich Cobb",
    phones: ["(503) 508-7641"],
    services: [],
  },
  {
    name: "Living Word Tabernacle",
    city: "Campbell",
    state: "Missouri",
    zip: "63933",
    country: "U.S.A.",
    address: "31309 State Hwy 53",
    lat: 36.499567,
    lng: -90.077634,
    status: "Self-identified listing",
    website: "https://livingwordtabernacle.com/",
    pastor: "Bill Ivy",
    phones: ["(573) 792-3787"],
    email: "billivy@livingwordtabernacle.com",
    services: [],
  },
  {
    name: "Restored Word Fellowship",
    city: "Edmonton",
    state: "Alberta",
    zip: "T6E 2Y1",
    country: "Canada",
    address: "6610 86 St NW",
    lat: 53.5022962,
    lng: -113.4610716,
    status: "Self-identified listing",
    website: "https://rwf.life/",
    pastor: "Moses Ndala",
    phones: ["(780) 242-2161"],
    services: [],
  },
  {
    name: "Manifested Word Assembly",
    city: "Spruce Grove",
    state: "Alberta",
    zip: "T7X 2Z8",
    country: "Canada",
    address: "75 South Avenue",
    lat: 53.5265,
    lng: -113.909,
    status: "Self-identified listing",
    website: "https://www.manifestedwordassembly.ca/",
    phones: ["(780) 913-8040"],
    email: "manifestedwordassembly@gmail.com",
    services: [
      "Sunday School · 9:45 AM MT",
      "Sunday · 10:00 AM & 5:00 PM MT",
      "Wednesday · 7:00 PM MT",
    ],
  },
  {
    name: "Calgary Living Word Assembly",
    city: "Calgary",
    state: "Alberta",
    zip: "",
    country: "Canada",
    address: "8 Beulah Vesta Rd",
    lat: 51.089,
    lng: -114.142,
    status: "Known fellowship",
    website: "https://www.calgarylivingword.com/",
    pastor: "Barry Johnson",
    phones: ["(403) 899-9160"],
    email: "pastor@calgarylivingword.com",
    services: ["Sunday · 10:00 AM MT", "Wednesday · 7:30 PM MT"],
  },
  {
    name: "Living Word Fellowship",
    city: "Aldergrove",
    state: "British Columbia",
    zip: "V4W 3N6",
    country: "Canada",
    address: "2623 272 Street",
    lat: 49.0527,
    lng: -122.4706,
    status: "Self-identified listing",
    website: "https://www.lwf.church/",
    pastor: "Chris",
    phones: ["(604) 625-1555", "(604) 625-1551"],
    email: "info@livingwordfellowship.ca",
    services: [
      "Sunday School · 9:45 AM PT",
      "Sunday · 10:30 AM PT",
      "Wednesday · 7:30 PM PT",
      "Thursday Prayer Meeting · 7:30 PM PT",
    ],
  },
  {
    name: "Bible Believers Fellowship",
    city: "Grande Prairie",
    state: "Alberta",
    zip: "T8X 4K4",
    country: "Canada",
    address: "70001 Township Road 720",
    lat: 55.224,
    lng: -118.803,
    status: "Self-identified listing",
    website: "https://biblebelievers.ca/about",
    pastor: "Darren Boyer",
    phones: ["(780) 831-4567"],
    services: ["Sunday · 10:30 AM MT", "Wednesday · 7:30 PM MT"],
  },
  {
    name: "Tabernaculo Piedra de Corona",
    city: "San Marcos",
    state: "California",
    zip: "92069",
    country: "U.S.A.",
    address: "888 Rancheros Drive, Suite E",
    lat: 33.1368,
    lng: -117.1365,
    status: "Self-identified listing",
    website:
      "https://www.google.com/maps/search/?api=1&query=888+Rancheros+Drive+Suite+E+San+Marcos+CA+92069",
    pastor: "Rizaldo Evangelista",
    phones: ["(760) 682-5832"],
    email: "tpc.capstone08@gmail.com",
    services: ["Sunday · 9:30 AM PT", "Thursday · 7:00 PM PT"],
  },
];
// These optional offices appear on the map when a visitor turns them on. They
// share the ChurchListing shape so the same search and map code can draw them.
const vgrOffices: ChurchListing[] = [
  {
    name: "VGR International Headquarters",
    city: "Jeffersonville",
    state: "Indiana",
    zip: "47130",
    country: "U.S.A.",
    address: "5911 Charlestown Pike",
    lat: 38.35,
    lng: -85.67,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/contactus",
    phones: ["812-256-1177"],
    email: "vogr@branham.org",
    services: [],
  },
  {
    name: "VGR Quebec Office",
    city: "Bécancour",
    state: "Quebec",
    zip: "G9H 4P7",
    country: "Canada",
    address: "1095 av. des Oiselets",
    lat: 46.34,
    lng: -72.43,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["450-627-1686"],
    email: "canada@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Angola Office",
    city: "Luanda",
    state: "",
    zip: "",
    country: "Angola",
    address: "Rua Josefina Bakita, Sector 12, Bairro Sapú",
    lat: -8.84,
    lng: 13.23,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+244 92 13 50 155"],
    email: "angola@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Benin Office",
    city: "Cotonou",
    state: "",
    zip: "",
    country: "Benin",
    address: "471 Maison Lawson Sikècodji",
    lat: 6.37,
    lng: 2.39,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+229 21 33 68 46"],
    email: "benin@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Burundi Office",
    city: "Bujumbura",
    state: "",
    zip: "",
    country: "Burundi",
    address: "17 Avenue Bweru, Commune Mukaza",
    lat: -3.38,
    lng: 29.36,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+257 79 62 25 02"],
    services: [],
  },
  {
    name: "VGR Cameroon Office",
    city: "Douala",
    state: "Wouri",
    zip: "",
    country: "Cameroon",
    address: "B.P. 4353",
    lat: 4.05,
    lng: 9.77,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+237 99 64 70 10"],
    email: "cameroon@vgroffice.org",
    services: [],
  },
  {
    name: "VGR DRC–Goma Office",
    city: "Goma",
    state: "North Kivu",
    zip: "",
    country: "DR Congo",
    address: "099 Avenue Présidentielle, Quartier Himbi",
    lat: -1.68,
    lng: 29.23,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "goma@vgroffice.org",
    services: [],
  },
  {
    name: "VGR DRC–Kinshasa Office",
    city: "Kinshasa",
    state: "",
    zip: "",
    country: "DR Congo",
    address: "82, 13ème Rue Limete, Quartier Industriel",
    lat: -4.33,
    lng: 15.31,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "congo@vgroffice.org",
    services: [],
  },
  {
    name: "VGR DRC–Kisangani Office",
    city: "Kisangani",
    state: "",
    zip: "",
    country: "DR Congo",
    address: "16, 6e Avenue Lac Moero, Commune Makiso",
    lat: 0.52,
    lng: 25.2,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "kisangani@vgroffice.org",
    services: [],
  },
  {
    name: "VGR DRC–Lubumbashi Office",
    city: "Lubumbashi",
    state: "Katanga",
    zip: "",
    country: "DR Congo",
    address: "8 Avenue Kapenda, Quartier Centre-Ville",
    lat: -11.66,
    lng: 27.48,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "lubumbashi@vgroffice.org",
    services: [],
  },
  {
    name: "VGR DRC–Mbandaka Office",
    city: "Mbandaka",
    state: "Équateur",
    zip: "",
    country: "DR Congo",
    address: "5288 Avenue Bolenge, Quartier Boyera",
    lat: 0.05,
    lng: 18.26,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "mbandaka@vgroffice.com",
    services: [],
  },
  {
    name: "VGR DRC–Mbuji-Mayi Office",
    city: "Mbuji-Mayi",
    state: "Kasaï-Oriental",
    zip: "",
    country: "DR Congo",
    address: "69 Avenue Lusambo, Quartier Kashala Bonzola",
    lat: -6.14,
    lng: 23.59,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "mbuji-mayi@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Gabon Office",
    city: "Libreville",
    state: "",
    zip: "",
    country: "Gabon",
    address: "Zone Économique de Nkok, Quartier Mitanda",
    lat: 0.39,
    lng: 9.45,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+241 07 77 94 420"],
    email: "gabon@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Ghana Office",
    city: "Tema",
    state: "Greater Accra",
    zip: "",
    country: "Ghana",
    address: "Community 12, P.O. Box CO1662",
    lat: 5.67,
    lng: 0,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "ghana@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Ivory Coast Office",
    city: "Abidjan",
    state: "",
    zip: "",
    country: "Ivory Coast",
    address: "01 BP 583, Abidjan 01",
    lat: 5.36,
    lng: -4.01,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "ivorycoast@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Kenya Office",
    city: "Nairobi",
    state: "",
    zip: "00100",
    country: "Kenya",
    address: "Limoro Estate, House 1, Silver Garden Drive",
    lat: -1.29,
    lng: 36.82,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+254 202 244702"],
    email: "kenya@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Malawi Office",
    city: "Limbe-Blantyre",
    state: "",
    zip: "",
    country: "Malawi",
    address: "Jomo Kenyatta Street, near Kanjedza roundabout",
    lat: -15.8,
    lng: 35.06,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+265 99 99 44 22 1"],
    email: "malawi@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Mozambique Office",
    city: "Chimoio",
    state: "",
    zip: "",
    country: "Mozambique",
    address: "Bairro Trangapasso, P.O. Box 377",
    lat: -19.12,
    lng: 33.48,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+258 84 064 9765"],
    email: "mozambique@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Namibia Office",
    city: "Windhoek",
    state: "",
    zip: "9000",
    country: "Namibia",
    address: "P.O. Box 23933",
    lat: -22.56,
    lng: 17.08,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "namibia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Nigeria Office",
    city: "Magboro",
    state: "Lagos State",
    zip: "",
    country: "Nigeria",
    address: "Km 14 Lagos–Ibadan Expressway, Punch Bus Stop",
    lat: 6.72,
    lng: 3.42,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+234 803 330 9954"],
    email: "nigeria@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Republic of Congo Office",
    city: "Brazzaville",
    state: "",
    zip: "",
    country: "Republic of Congo",
    address: "2 Rue Tsaba at Avenue de la Paix",
    lat: -4.27,
    lng: 15.28,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "brazzaville@vgroffice.org",
    services: [],
  },
  {
    name: "VGR South Africa Office",
    city: "Cape Town",
    state: "Western Cape",
    zip: "7140",
    country: "South Africa",
    address: "2 Jan Bruin Street, Strand",
    lat: -34.11,
    lng: 18.83,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+27 82 896 3044"],
    email: "southafrica@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Rwanda Office",
    city: "Kigali",
    state: "",
    zip: "",
    country: "Rwanda",
    address: "6 Avenue 377 St., Umudugudu Y’Akaruvusha",
    lat: -1.94,
    lng: 30.06,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+250 78 851 11 85"],
    email: "rwanda@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Senegal Office",
    city: "Dakar",
    state: "",
    zip: "",
    country: "Senegal",
    address: "Friendship 2, Rue AAB2",
    lat: 14.72,
    lng: -17.47,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "mathias@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Tanzania Office",
    city: "Dar es Salaam",
    state: "",
    zip: "",
    country: "Tanzania",
    address: "63 Mbezi Juu Zawadi",
    lat: -6.79,
    lng: 39.21,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+255 736 888 555"],
    email: "tanzania@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Togo Office",
    city: "Lomé",
    state: "",
    zip: "",
    country: "Togo",
    address: "119 rue Totsi Djidjolé",
    lat: 6.17,
    lng: 1.23,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "togo@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Uganda Office",
    city: "Kampala",
    state: "",
    zip: "",
    country: "Uganda",
    address: "Suite 4, Green Leaves Complex, 28 Chorley Crescent",
    lat: 0.31,
    lng: 32.62,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+256 392 597245"],
    email: "uganda@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Zambia Office",
    city: "Lusaka",
    state: "",
    zip: "",
    country: "Zambia",
    address: "Plot 4 Kapumpe Road, Prospect Hill, Woodlands",
    lat: -15.42,
    lng: 28.32,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+260 211 220627"],
    email: "zambia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Zimbabwe Office",
    city: "Harare",
    state: "",
    zip: "",
    country: "Zimbabwe",
    address: "8 St. Annes Road, Avondale",
    lat: -17.82,
    lng: 31.05,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "zimbabwe@vgroffice.org",
    services: [],
  },
  {
    name: "VGR India Office",
    city: "Chennai",
    state: "Tamil Nadu",
    zip: "600034",
    country: "India",
    address: "19 (New No. 28) Shenoy Rd, Nungambakkam",
    lat: 13.06,
    lng: 80.24,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international/intl_india",
    email: "india@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Indonesia Office",
    city: "Indonesia",
    state: "",
    zip: "",
    country: "Indonesia",
    address: "Contact the office for its local address",
    lat: -2.55,
    lng: 118.01,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+62 812-1948-432"],
    email: "indonesia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Pakistan Office",
    city: "Karachi",
    state: "Sindh",
    zip: "75500",
    country: "Pakistan",
    address: "E-227 Defence View Phase II",
    lat: 24.86,
    lng: 67.06,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+92 21 35891078"],
    email: "pakistan@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Philippines Office",
    city: "Quezon City",
    state: "Metro Manila",
    zip: "",
    country: "Philippines",
    address: "019 St. Mary Street, Barangay E. Rodriguez Sr., Cubao",
    lat: 14.63,
    lng: 121.04,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+63 908 8877017"],
    email: "philippines@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Australia Office",
    city: "Oakford",
    state: "Western Australia",
    zip: "6121",
    country: "Australia",
    address: "648 Rowley Road",
    lat: -32.2,
    lng: 115.93,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+61 418 227 306"],
    email: "australia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Europe Office",
    city: "Nieuw-Buinen",
    state: "",
    zip: "9521 JA",
    country: "Netherlands",
    address: "Drentse Poort 12A",
    lat: 52.96,
    lng: 6.95,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+31 599 651570"],
    email: "europe@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Finland Office",
    city: "Espoo",
    state: "",
    zip: "02760",
    country: "Finland",
    address: "Kirstinmaki 11B",
    lat: 60.21,
    lng: 24.66,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "finland@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Romania Office",
    city: "Uliuc",
    state: "Timiș",
    zip: "307361",
    country: "Romania",
    address: "Uliuc 131B",
    lat: 45.68,
    lng: 21.36,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+40 256 411473"],
    email: "romania@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Russia Office",
    city: "Pushkin",
    state: "Saint Petersburg",
    zip: "196608",
    country: "Russia",
    address: "15-1 Boulevard A. Tolstogo",
    lat: 59.72,
    lng: 30.4,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "russia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Ukraine Office",
    city: "Pavlohrad",
    state: "Dnipropetrovsk",
    zip: "51400",
    country: "Ukraine",
    address: "P.O. Box 105",
    lat: 48.53,
    lng: 35.87,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+380 66 316 50 86"],
    email: "ukraine@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Argentina Office",
    city: "Caseros",
    state: "Buenos Aires",
    zip: "B1678EGT",
    country: "Argentina",
    address: "Calle Peru 3506 at Puán, Barrio Belgrano",
    lat: -34.61,
    lng: -58.56,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "argentina@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Bolivia Office",
    city: "La Paz",
    state: "",
    zip: "",
    country: "Bolivia",
    address: "Nuñez del Prado 50 vc, P.O. Box 6738",
    lat: -16.49,
    lng: -68.12,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "bolivia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Brazil Office",
    city: "São José dos Campos",
    state: "São Paulo",
    zip: "12227-560",
    country: "Brazil",
    address: "Rua Goiabeiras 151, Chácaras São José",
    lat: -23.22,
    lng: -45.9,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "brazil@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Central Mexico Office",
    city: "Cuquío",
    state: "Jalisco",
    zip: "45480",
    country: "Mexico",
    address: "La Mojarra S/N, Localidad La Mojarra",
    lat: 20.93,
    lng: -103.03,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "guadalajara@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Chile Office",
    city: "Penco",
    state: "Biobío",
    zip: "",
    country: "Chile",
    address: "Pje. 1 Casa 86, Villa Lomas de Penco",
    lat: -36.74,
    lng: -72.99,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "chile@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Colombia Office",
    city: "Medellín",
    state: "Antioquia",
    zip: "",
    country: "Colombia",
    address: "Carrera 77 AA No. 45 G-39, Barrio Velódromo",
    lat: 6.25,
    lng: -75.58,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "colombia@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Costa Rica Office",
    city: "San José",
    state: "",
    zip: "",
    country: "Costa Rica",
    address: "Comercial Alto Plaza 25, El Alto, Guadalupe",
    lat: 9.93,
    lng: -84.05,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "costarica@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Ecuador Office",
    city: "Daule",
    state: "Guayas",
    zip: "",
    country: "Ecuador",
    address: "Urbanización Opalo Mz. 4 Villa 28, La Joya",
    lat: -1.86,
    lng: -79.98,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "ecuador@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Honduras Office",
    city: "Tegucigalpa",
    state: "",
    zip: "",
    country: "Honduras",
    address: "Casa 2301, 1 Calle, 2 Avenida, Colonia La Primavera",
    lat: 14.07,
    lng: -87.19,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "honduras@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Mexico City Office",
    city: "Mexico City",
    state: "",
    zip: "04200",
    country: "Mexico",
    address: "Cerro del Cubilete 140, Campestre Churubusco",
    lat: 19.34,
    lng: -99.14,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "mexico@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Nicaragua Office",
    city: "Managua",
    state: "",
    zip: "",
    country: "Nicaragua",
    address: "P.O. Box 616, Sucursal Jorge Navarro",
    lat: 12.11,
    lng: -86.24,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "nicaragua@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Northern Mexico Office",
    city: "Monterrey",
    state: "Nuevo León",
    zip: "",
    country: "Mexico",
    address: "Calle Zapopan 4205, Residencial Cedros",
    lat: 25.69,
    lng: -100.32,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "monterrey@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Panama Office",
    city: "La Chorrera",
    state: "Panamá Oeste",
    zip: "",
    country: "Panama",
    address: "Calle Bolivia 6, Cooperativa Virgen de Guadalupe",
    lat: 8.88,
    lng: -79.78,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    phones: ["+507 640-9412"],
    email: "panama@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Paraguay/Uruguay Office",
    city: "Asunción",
    state: "",
    zip: "",
    country: "Paraguay",
    address: "Casilla de Correo 13070, Shopping del Sol",
    lat: -25.27,
    lng: -57.58,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "paraguay@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Peru Office",
    city: "Lima",
    state: "",
    zip: "",
    country: "Peru",
    address: "Bartolomé de Las Casas 484, Los Jardines, San Martín de Porres",
    lat: -12.0,
    lng: -77.08,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "peru@vgroffice.org",
    services: [],
  },
  {
    name: "VGR Venezuela Office",
    city: "Barquisimeto",
    state: "Lara",
    zip: "",
    country: "Venezuela",
    address: "Avenida Portugal, Casa 5-90, Santa Elena Norte",
    lat: 10.07,
    lng: -69.32,
    status: "Voice of God Recordings office",
    kind: "office",
    website: "https://branham.org/en/international",
    email: "venezuela@vgroffice.org",
    services: [],
  },
];
// Imported listings confirmed by the church are marked as known fellowships.
// A Set is a collection for quick membership checks, similar to Python's set.
const knownImportedChurches = new Set([
  "Walk with Him Int. 3cities fellowship",
  "Saskatoon Tabernacle",
  "Church of The Lord Jesus Christ",
]);
// Remove imported duplicates already present in the curated list. `filter`
// works like a Python list comprehension with an `if` condition.
const curatedChurchKeys = new Set(
  churches.map((church) => `${church.name}|${church.city}`.toLowerCase()),
);
const importedChurches = (lwbChurchesRaw as ChurchListing[])
  .filter((church) => !curatedChurchKeys.has(`${church.name}|${church.city}`.toLowerCase()))
  .map((church) =>
    knownImportedChurches.has(church.name)
      ? {
          ...church,
          status: "Known fellowship",
          ...(church.name === "Saskatoon Tabernacle" ? { country: "Canada", zip: "S0K 0A2" } : {}),
        }
      : church,
  );
const allChurches = [...churches, ...importedChurches];
const directoryEntries = [...allChurches, ...vgrOffices];
// The JSON file supplies the larger imported directory; the small curated list
// above lets us correct details without editing imported data directly. These
// combined arrays are reused by search and map rendering.

// Coordinates for commonly searched postal codes. Other ZIP/postal codes are
// looked up from Zippopotam.us below. The visitor's device location is not used
// as the ZIP search origin: the code they typed determines the map center.
const knownZips: Record<string, [number, number]> = {
  "99201": [47.658, -117.426],
  "83801": [47.948, -116.708],
  "83814": [47.677, -116.78],
  "83864": [48.288295, -116.566909],
  "99201": [47.66, -117.43],
  "83651": [43.581, -116.59],
  "98225": [48.7830054, -122.5193792],
  "45801": [40.742, -84.125],
  "85374": [33.64, -112.382],
  "06074": [41.824, -72.551],
  E3B8V8: [45.883, -66.586],
  "43545": [41.392, -84.126],
  "49267": [41.773, -83.738],
  "24073": [37.129, -80.408],
  "31216": [32.745, -83.695],
  "76022": [32.844, -97.143],
  "92069": [33.1368, -117.1365],
  "97361": [44.861101, -123.210976],
  "28658": [35.677476, -81.302974],
  "47130": [38.333527, -85.68077],
  "29902": [32.40022, -80.694407],
  "63933": [36.499567, -90.077634],
  V3S7P4: [49.109, -122.706],
  T5R1Z1: [53.526, -113.588],
  T6E2Y1: [53.5022962, -113.4610716],
  T7X2Z8: [53.5265, -113.909],
  V4W3N6: [49.0527, -122.4706],
  T8X4K4: [55.224, -118.803],
  S0J3A0: [53.009131, -105.14801],
  S0J1H0: [53.009131, -105.14801],
};
function distanceInMiles(from: [number, number], to: [number, number]) {
  // The Haversine formula estimates miles between latitude/longitude points
  // while accounting for Earth's curve. Think of this as a Python helper or
  // C++ free function: it takes inputs and returns one number.
  const earthRadiusMiles = 3959;
  const radiansPerDegree = Math.PI / 180;
  const latitudeChange = (to[0] - from[0]) * radiansPerDegree;
  const longitudeChange = (to[1] - from[1]) * radiansPerDegree;
  const halfChord =
    Math.sin(latitudeChange / 2) ** 2 +
    Math.cos(from[0] * radiansPerDegree) *
      Math.cos(to[0] * radiansPerDegree) *
      Math.sin(longitudeChange / 2) ** 2;

  return 2 * earthRadiusMiles * Math.asin(Math.sqrt(halfChord));
}

function listingKey(church: ChurchListing) {
  // Names alone are not unique, so include coordinates and listing kind. React
  // uses this stable key to tell one result apart from the next.
  return `${church.kind ?? "church"}-${church.name}-${church.lat}-${church.lng}`;
}

export default function Directory() {
  const editing = useSiteEditMode();
  // React state is the component's changing data. Updating it asks React to
  // redraw the page, a little like changing a member and calling render in C++.
  const [feedback, setFeedback] = useState<FeedbackForm | null>(null);
  const [query, setQuery] = useState("");
  const [postalLookup, setPostalLookup] = useState<{
    code: string;
    origin: [number, number] | null;
    pending: boolean;
  } | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [showOffices, setShowOffices] = useState(false);
  const resultsPanelRef = useRef<HTMLElement>(null);
  const mapPanelRef = useRef<HTMLDivElement>(null);
  const pendingPostalFocusRef = useRef(false);
  const [mapFocus, setMapFocus] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    token: number;
    church?: ChurchListing;
  } | null>(null);
  // Load published records from D1. Keep the bundled snapshot as a fallback
  // while the database is being provisioned or if it is temporarily unavailable.
  const [liveEntries, setLiveEntries] = useState<ChurchListing[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/directory", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (!Array.isArray(data.entries) || controller.signal.aborted) return;
        const entries: ChurchListing[] = data.entries;
        setLiveEntries(entries);
        const id = Number(new URLSearchParams(window.location.search).get("listing"));
        const listing = id > 0 && entries.find(entry => entry.id === id);
        if (listing) {
          setShowOffices(listing.kind === "office");
          setSelectedKey(listingKey(listing));
          setMapFocus({ lat: listing.lat, lng: listing.lng, zoom: 12, token: Date.now(), church: listing });
        }
      })
      .catch(() => { /* Retain the snapshot if the database cannot be reached. */ });
    return () => controller.abort();
  }, []);
  const visibleEntries = useMemo(() => {
    const entries = liveEntries ?? directoryEntries;
    return showOffices ? entries : entries.filter((entry) => entry.kind !== "office");
  }, [liveEntries, showOffices]);

  const searchTerm = query.trim();
  const normalizedPostalCode = searchTerm.toUpperCase().replace(/\s/g, "");
  const isUsZip = /^\d{5}$/.test(searchTerm);
  const isCanadianPostalCode = /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i.test(searchTerm);
  const isPostalCode = isUsZip || isCanadianPostalCode;
  const currentPostalLookup = postalLookup?.code === normalizedPostalCode ? postalLookup : null;
  const postalOrigin = isPostalCode
    ? (knownZips[normalizedPostalCode] ?? currentPostalLookup?.origin ?? null)
    : null;

  // Called by church-name buttons in the scrolling results. It selects the
  // church, tells the map where to fly, and scrolls the map into view.
  const focusChurchOnMap = (church: ChurchListing) => {
    pendingPostalFocusRef.current = false;
    setSelectedKey(listingKey(church));
    setMapFocus({
      lat: church.lat,
      lng: church.lng,
      zoom: 12,
      token: Date.now(),
      church,
    });
    requestAnimationFrame(() =>
      mapPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  // A postal search centers on the ZIP/postal-code coordinates themselves.
  const focusPostalCodeOnMap = (origin: [number, number]) => {
    pendingPostalFocusRef.current = false;
    setMapFocus({ lat: origin[0], lng: origin[1], zoom: 9.5, token: Date.now() });
  };

  // Run a lookup after the search text becomes a postal code. In Python terms,
  // this is like a callback that runs after the component's input data changes.
  useEffect(() => {
    if (!isPostalCode) {
      setPostalLookup(null);
      return;
    }

    const cachedOrigin = knownZips[normalizedPostalCode];
    if (cachedOrigin) {
      setPostalLookup({ code: normalizedPostalCode, origin: cachedOrigin, pending: false });
      return;
    }

    const controller = new AbortController();
    setPostalLookup({ code: normalizedPostalCode, origin: null, pending: true });
    const countryCode = isUsZip ? "us" : "ca";
    const apiPostalCode = isCanadianPostalCode
      ? `${normalizedPostalCode.slice(0, 3)} ${normalizedPostalCode.slice(3)}`
      : normalizedPostalCode;

    // Look up coordinates only if they are not in the small built-in table.
    // Abort an older request if the visitor starts typing a different code.
    fetch(`https://api.zippopotam.us/${countryCode}/${encodeURIComponent(apiPostalCode)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as {
          places?: Array<{ latitude?: string; longitude?: string }>;
        };
      })
      .then((data) => {
        const place = data?.places?.[0];
        const latitude = Number(place?.latitude);
        const longitude = Number(place?.longitude);
        const origin =
          Number.isFinite(latitude) && Number.isFinite(longitude)
            ? ([latitude, longitude] as [number, number])
            : null;
        setPostalLookup({ code: normalizedPostalCode, origin, pending: false });
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setPostalLookup({ code: normalizedPostalCode, origin: null, pending: false });
      });

    return () => controller.abort();
  }, [isCanadianPostalCode, isPostalCode, isUsZip, normalizedPostalCode]);

  // If Enter was pressed before a postal lookup finished, focus the map as soon
  // as coordinates arrive. The ref is a one-time flag that does not itself
  // trigger a redraw, similar to a private flag in a C++ class.
  useEffect(() => {
    if (!pendingPostalFocusRef.current || !isPostalCode || !currentPostalLookup) return;
    if (currentPostalLookup.pending) return;
    pendingPostalFocusRef.current = false;
    if (currentPostalLookup.origin) focusPostalCodeOnMap(currentPostalLookup.origin);
  }, [currentPostalLookup, isPostalCode]);

  // `useMemo` caches this calculation until its inputs change. That avoids
  // recalculating every distance and sorting the directory on each redraw.
  const nearestPostalEntries = useMemo(() => {
    if (!postalOrigin) return [];
    return visibleEntries
      .map((church) => ({
        ...church,
        distance: Math.round(distanceInMiles(postalOrigin, [church.lat, church.lng])),
      }))
      .sort((first, second) => first.distance - second.distance);
  }, [postalOrigin, visibleEntries]);
  // Only the three closest visible listings become ZIP-search map markers,
  // keeping the map readable. The scrolling list can still show every nearby
  // church and enabled office. Add a farther selected record so it can be focused.
  // A ZIP search controls the camera and nearby result order, but it must not
  // remove the rest of the directory from the map. Keep every visible listing
  // as a marker so zooming out reveals other regions without clearing the query.
  const mapEntries = visibleEntries;

  // The list and the map have separate jobs: the map shows the nearby three,
  // while ZIP results keep all listings within 50 miles (or the three closest
  // if fewer than two are nearby). Selecting a result shows its full details.
  const results = useMemo(() => {
    if (selectedKey) {
      const selected = visibleEntries.find((c) => listingKey(c) === selectedKey);
      return selected ? [{ ...selected, distance: 0 }] : [];
    }
    if (isPostalCode) {
      if (!postalOrigin) return [];
      const churchesWithin50Miles = nearestPostalEntries.filter((church) => church.distance <= 50);

      return churchesWithin50Miles.length > 1
        ? churchesWithin50Miles
        : nearestPostalEntries.slice(0, 3);
    }
    return visibleEntries
      .filter(
        (c) =>
          !searchTerm.toLowerCase() ||
          `${c.name} ${c.city} ${c.state} ${c.country ?? ""} ${c.zip} ${c.pastor ?? ""} ${c.assistantPastor ?? ""} ${c.associateMinister ?? ""} ${c.contact ?? ""}`
            .toLowerCase()
            .includes(searchTerm.toLowerCase()),
      )
      .map((c) => ({ ...c, distance: 0 }));
  }, [isPostalCode, nearestPostalEntries, postalOrigin, query, selectedKey, visibleEntries]);
  // Avoid rendering hundreds of cards for broad text searches at once.
  const displayedResults = results.slice(0, 80);

  // Both pressing Enter and clicking Search submit this form. preventDefault
  // keeps the browser from navigating away or reloading the page.
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSelectedKey(null);
    requestAnimationFrame(() =>
      mapPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );

    if (isPostalCode) {
      // The visitor's typed postal code takes priority over device location. If
      // its lookup is still running, remember to center the map when it ends.
      const origin = knownZips[normalizedPostalCode] ?? currentPostalLookup?.origin;
      if (origin) {
        focusPostalCodeOnMap(origin);
      } else if (currentPostalLookup?.pending) {
        pendingPostalFocusRef.current = true;
      }
      return;
    }

    // Prefer a church whose name exactly matches the search. Otherwise focus
    // the first matching church so text searches still move the map somewhere.
    const exactChurch = results.find(
      (church) => church.name.toLowerCase() === searchTerm.toLowerCase(),
    );
    const church = exactChurch ?? results[0];
    if (church) {
      setMapFocus({ lat: church.lat, lng: church.lng, zoom: 12, token: Date.now(), church });
    }
  };

  const location = (c: ChurchListing) =>
    [c.city, c.state, c.zip, c.country]
      .filter(Boolean)
      .join(", ")
      .replace(`, ${c.zip}`, ` ${c.zip}`);
  return (
    <main className="directory-page">
      <header className="directory-header">
        <a href="/" className="wordmark">
          <img className="site-logo" src="/solomons-porch-logo.png" alt="Solomon’s Porch logo" />
          <span>
            Solomon’s Porch <small>Message Church Directory</small>
          </span>
        </a>
        <a href="/">
          <ArrowLeft size={16} /> Church home
        </a>
      </header>
      <section className="directory-hero">
        <p className="eyebrow"><EditableText field="directory.eyebrow" /></p>
        <h1><EditableText field="directory.title" /></h1>
        <p><EditableText field="directory.searchIntro" /></p>
        <p className="directory-postal-attribution">
          Postal coordinates from <a href="https://www.geonames.org/">GeoNames</a> via{" "}
          <a href="https://www.zippopotam.us/">Zippopotam.us</a>.
        </p>
        {/* A form lets Enter and the Search button share the same handler. */}
        <form className="search-box" onSubmit={handleSearch}>
          <Search />
          <label className="sr-only" htmlFor="directory-search">
            Search churches, pastors, and contacts
          </label>
          <input
            id="directory-search"
            value={query}
            onChange={(e) => {
              setSelectedKey(null);
              pendingPostalFocusRef.current = false;
              setQuery(e.target.value);
            }}
            placeholder="ZIP, church, pastor, or contact"
          />
          <button type="submit">Search</button>
        </form>
      </section>
      <section className="directory-intro">
        <div className="directory-intro-copy">
          <p className="section-number"><EditableText field="directory.aboutLabel" /></p>
        </div>
        <div className="directory-intro-prose">
          <p>
            <EditableText field="directory.aboutLead" />{" "}<a href="/resources">Message</a>{" "}<EditableText field="directory.aboutEnd" />
          </p>
          <p><EditableText field="directory.aboutNotice" /></p>
          <p>
            <strong><EditableText field="directory.blessing" /></strong>
          </p>
        </div>
        <aside className="directory-contact">
          <Church />
          <div>
            <span><EditableText field="directory.contactPrompt" /></span>
            <button type="button" className="feedback-trigger" onClick={() => setFeedback({ kind: "submission" })}>
              Submit a church
            </button>
          </div>
        </aside>
      </section>
      {feedback && <DirectoryFeedback request={feedback} close={() => setFeedback(null)} />}
      <section className="directory-display-options" aria-label="Directory display options">
        <div>
          <Building2 />
          <span>
            <strong><EditableText field="directory.officesTitle" /></strong>
            <small><EditableText field="directory.officesDescription" /></small>
          </span>
        </div>
        <button
          type="button"
          className={`directory-office-switch${showOffices ? " is-on" : ""}`}
          role="switch"
          aria-checked={showOffices}
          aria-label={`${showOffices ? "Hide" : "Show"} Voice of God Recordings offices`}
          onClick={() => {
            setShowOffices((current) => !current);
            setSelectedKey(null);
          }}
        >
          <span className="directory-office-switch__track" aria-hidden="true">
            <i />
          </span>
          <span>{showOffices ? "Shown" : "Hidden"}</span>
        </button>
      </section>
      <section className="directory-workspace">
        <div className="map-panel" ref={mapPanelRef}>
          {/* Give the map only its current marker set; focus is passed separately. */}
          <InteractiveMap
            churches={mapEntries}
            focus={mapFocus}
            onSelect={(church) => {
              setSelectedKey(listingKey(church));
              requestAnimationFrame(() =>
                resultsPanelRef.current?.scrollTo({ top: 0, behavior: "smooth" }),
              );
            }}
          />
        </div>
        {/* This list stays complete even when a postal search limits map markers. */}
        <aside className="results-panel" ref={resultsPanelRef}>
          <div className="results-title">
            <span>
              {selectedKey
                ? "Selected listing"
                : `${results.length} ${results.length === 1 ? "listing" : "listings"}`}
            </span>
            <small>
              {selectedKey
                ? "Full details from the map"
                : isPostalCode
                  ? "Nearest churches to " + query
                  : showOffices
                    ? "Churches & VGR offices"
                    : "Churches"}
            </small>
            {selectedKey && (
              <button
                type="button"
                className="show-all-listings"
                onClick={() => setSelectedKey(null)}
              >
                Show all listings
              </button>
            )}
            {results.length > displayedResults.length && (
              <em>
                Showing the first {displayedResults.length}. Search by church, city, region,
                country, or postal code to narrow the list.
              </em>
            )}
          </div>
          {results.length ? (
            displayedResults.map((c) => (
              <article className="church-result" key={listingKey(c)}>
                <div className="result-top">
                  <span className="church-icon">
                    {c.kind === "office" ? <Building2 /> : <Church />}
                  </span>
                  {c.kind === "office" && (
                    <span className="reviewed office-status">
                      <Building2 size={15} /> Voice of God Recordings office
                    </span>
                  )}
                </div>
                <h2>
                  <button
                    type="button"
                    className="church-result__select"
                    aria-label={`Show ${formatChurchName(c.name)} on the map`}
                    onClick={() => focusChurchOnMap(c)}
                  >
                    {formatChurchName(c.name)}
                  </button>
                </h2>
                <p>
                  <MapPin size={15} />
                  {c.address && (
                    <>
                      {c.address}
                      <br />
                    </>
                  )}
                  <span>{location(c)}</span>
                </p>
                {(c.pastor ||
                  c.assistantPastor ||
                  c.associateMinister ||
                  c.contact ||
                  c.phones ||
                  c.email) && (
                  <div className="church-leaders">
                    {c.pastor && (
                      <p>
                        <strong>Pastor:</strong> {c.pastor}
                      </p>
                    )}
                    {c.assistantPastor && (
                      <p>
                        <strong>Assistant Pastor:</strong> {c.assistantPastor}
                      </p>
                    )}
                    {c.associateMinister && (
                      <p>
                        <strong>Associate Minister:</strong> {c.associateMinister}
                      </p>
                    )}
                    {c.contact && (
                      <p>
                        <strong>Contact:</strong> {c.contact}
                      </p>
                    )}
                    {c.phones?.map((phone) => (
                      <p key={phone}>
                        <strong>Phone:</strong>{" "}
                        <a href={`tel:${phone.replace(/\D/g, "")}`}>{phone}</a>
                      </p>
                    ))}
                    {c.email && (
                      <p>
                        <strong>Email:</strong> <a href={`mailto:${c.email}`}>{c.email}</a>
                      </p>
                    )}
                  </div>
                )}
                {c.services.length > 0 && (
                  <div className="church-services">
                    {c.services.map((service) => (
                      <span key={service}>{service}</span>
                    ))}
                  </div>
                )}
                {c.source && (
                  <p className="directory-source">
                    Source:{" "}
                    <a
                      href={c.sourceUrl ?? "https://www.livingwordbroadcast.org/LWBChurchDirectory/"}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {c.source}
                    </a>
                  </p>
                )}
                {c.id && selectedKey === listingKey(c) && (
                  <button
                    type="button"
                    className="feedback-trigger"
                    onClick={() => setFeedback({ kind: "report", id: c.id!, name: formatChurchName(c.name) })}
                  >
                    <Flag size={15} aria-hidden="true" /> Report listing
                  </button>
                )}
                {editing && c.id && (
                  <a className="site-editor-record" href={`/admin?listing=${c.id}`}>
                    Edit listing<span className="sr-only"> for {formatChurchName(c.name)}</span>
                  </a>
                )}
                <div className="result-footer">
                  <span>
                    {/^\d{5}$|^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i.test(query.trim())
                      ? c.distance === 0
                        ? "In this postal area"
                        : `About ${c.distance} miles away`
                      : [c.city, c.state || c.country].filter(Boolean).join(", ")}
                  </span>
                  <a
                    href={c.website}
                    target={c.website.startsWith("http") ? "_blank" : undefined}
                    rel={c.website.startsWith("http") ? "noreferrer" : undefined}
                  >
                    {c.kind === "office"
                      ? "VGR information"
                      : c.website.startsWith("http")
                        ? "Visit website"
                        : "View church"}{" "}
                    →
                  </a>
                </div>
              </article>
            ))
          ) : (
            <div className="empty">
              <Search />
              <h2>{isPostalCode ? "No nearby listings found" : "No listing by that name"}</h2>
              <p>
                {isPostalCode && (!currentPostalLookup || currentPostalLookup.pending)
                  ? "Looking up that postal code…"
                  : isPostalCode && !currentPostalLookup?.origin
                    ? "That postal code could not be located. Check the code and try again."
                    : isPostalCode
                      ? "No listed fellowships were found near that postal code. Try another postal code."
                      : "Try a ZIP or Canadian postal code to find the nearest listed fellowship."}
              </p>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
