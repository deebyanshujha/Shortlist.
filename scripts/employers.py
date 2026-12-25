"""Cross-source company identifiers. V1 identifiers are also localStorage keys."""

import json
import re
from pathlib import Path

EXISTING = json.loads(
    Path(__file__).with_name("baseline.json").read_text(encoding="utf8")
)
TOPICS = {
    "Arrays",
    "Strings",
    "Linked List",
    "Hash Table",
    "Binary Search",
    "Two Pointers",
    "Stacks & Queues",
    "Graph",
    "Dynamic Programming",
    "Greedy",
    "Recursion",
    "Sorting",
    "Depth-first Search",
    "Matrices (2D Arrays)",
    "Binary Trees",
    "SQL",
    "Math",
    "Number Theory",
    "Bit Manipulation",
    "Trees",
    "Breadth-first Search",
    "Backtracking",
    "Binary Search Trees",
    "Heap",
    "Computational Geometry",
    "Tries",
    "Ad-Hoc",
}
IGNORE = {
    "unknown",
    "FAANG",
    "Ignite Intern",
    "Crowdsource by Google - Jaipur Community",
    "Amazon Microsoft",
    "DE Shaw India , Amazon",
    "Microsoft,Google",
    "Infosys, Walmart",
    "google, microsoft, amazon",
    "Amazon, Google, microsoft,",
    "AmazonWOW",
    "Amazon Kindle",
    "TCs iON",
    "TCS iON",
    "Coders",
    "product based",
    "Computer Science",
    "Product Based Company",
    "CS Fundamentals",
    "unknown company",
    "Various",
    "On campus",
    "Multiple Companies",
    "self",
    "Other",
    "Others",
}
# Only resolve documented brand spellings and entity variants. Keep subsidiaries
# separate when an employer name is ambiguous (for example Square and Block).
LABELS = """
TCS|Tata Consultancy Services|Tata Consultancy service (TCS)|Tata Consultancy Sevices|Tata Consulatnacy Services|Tata Consultancy Service|Tata Consultancy Services Limited
Infosys|Infosys Technologies Limited|Infosys privite limited
Accenture|Accenture Technology Solutions|Accenture Solutions Pvt. Ltd.
Cognizant|Cognizant technology pvt ltd|Cognizant Technology Solutions|CTS
Wipro|Wipro pvt|Wipro infotech
Capgemini|Capgemini Technology Services|Capegemini Consulting|Capegemini Consulting India Private Limited
Nagarro|Nagarro pvt limited
Paytm|One97 Communications Limited|One97 Communications
HCL|HCL Technologies
Meta|Facebook|FB
DE Shaw|D. E. Shaw India Private Limited|D.E. Shaw India
J.P. Morgan|JP Morgan Chase & Company|JPMorgan Chase|JPMorgan Chase & Co
Amazon|Amazon transportation|Amazon development services
Google|Google.com|Google Inc|Goole
Microsoft|Micrososft
Walmart Labs|Walmart|Walmart Global Tech
CitiGroup|Citi|Citicorp
Goldman Sachs|Goldman Sachs Services
C3.ai|C3 IoT
Zomato|Eternal Zomato
Gilt Groupe
Hudson River Trading|HRT
Meta|Facebook
Snap|Snapchat
Huawei|Huwaei
SAP|SAP Labs|SAP India
Samsung|Samsung Electronics|Samsung R&D Institute|Samsung(SRIB)|Samsung R&D
Tower Research Capital|Tower Research
IMC|IMC Trading
Jump Trading|Jump Trading Group
EY|Ernst & Young (EY)|Ernst & Young
Accolite|Accolite Digital
Infosys|Infosys Pvt Limited
Booking.com|Booking
PayPal|PayPal India Pvt Lt
IBM|IBM Ind  PVT LTD
Cisco|Cisco Systems|Cisco Systems India Pvt Ltd|Cisco tech
Intel|Intel Corporation
Oracle|Oracle Software Services Software
VMware|VMware Inc
Atlassian|Atlassion
National Instruments|NI (National Instruments)
NPCI|National Payments Coorperation India|National Payments Corporation of India|National Payments Corporation of India (NPCI)
Qualcomm|Qualcomm Technologies
Ola|Ola Cabs
Flipkart|Flipkart Internet
Info Edge|Info Edge India (Naukri.com)|InfoEdge India Private Limitied|Infoedge private limited|InfoEdge India
Freshworks|Freshworks Inc.
United Health Group|UnitedHealth Group|UHG
Citadel|Citadel LLC
Zoho|Zoho Corporation
HSBC|HSBC Global Banking and Markets
Dell|Dell Technologies|Dell India
Urban Company|UrbanClap|Urban Company (UrbanClap)
AMD
GSA Capital
NVIDIA
Jio|Reliance Jio
OYO
LinkedIn
PhonePe
Myntra
CodeNation|Code Nation
CRED
OpenAI
OpenText
Uber
ByteDance
Arista Networks
Acko
Disney+ Hotstar|Disney Hotstar|Hotstar
HashedIn|HashedIn by Deloitte
BNY Mellon|Bank of New York Mellon (BNY Mellon)
FedEx
Netflix
Info Edge|Naukri.com
Swiggy|Swiggy private limited
Amadeus|Amadeus Lab|Amadeus Labs
BNY Mellon|BNY
Standard Chartered|Standard Chartered Bank
Arcesium
Citiustech
UKG|Ultimate Kronos Group (UKG)|UKG (Ultimate Kronos Group)
United Health Group|UHG
MAQ Software
Hewlett Packard Enterprise|HPE
HP|HP Inc
Tata 1mg
Altimetrik
Mastercard
Palo Alto Networks
GO-JEK|Gojek
LTI Mindtree|LTI Mindtree (L&T Infotech)|LTIMindtree
TikTok
Intuit
Salesforce
Adobe
Starbucks
Info Edge|Naukri
Bajaj Finserv
BlackRock
Cyber Infrastructure|CIS - Cyber Infrastructure
Lenskart|Lenskart.com
Thoughtworks
Blackstone
GlobalLogic|GlobalLogic Technologies
Broadridge
Razorpay
Bigbasket|Big Basket
American Express|Amex
Media.net
Docusign
Twilio
Airtel
Dream11
BYJU'S|BYJUS
FactSet|FactSet Research Systems INC.
McKinsey|McKinsey & Company
BCG|Boston Consulting Group
Expedia|Expedia Group
Airbus SE|Airbus
IDEA|Idea Cellular
Meta|Facebook.com
Airbnb
Meta|Meta Platforms
BharatPe
MakeMyTrip
JP Morgan|JPMorgan Chase and Co.
Walmart Labs|Walmart Labs India
Machine Zone|Machinezone
Instacart
PayU
Zepto
Fiverr
ServiceNow
Cloudflare
HBO

Blinkit
Doordash
Squarespace
Nutanix
EY|EY India
Samsung|Samsung Electronics India
Accenture|Accenture Solutions
"""


def key(s):
    return re.sub(r"[\W_]+", "", s.casefold())


def short(raw):
    # Strip legal suffixes, preserving the rest of the employer's name.
    return re.sub(
        r"(?i)(?:,?\s+(?:pvt\.?\s*(?:ltd\.?|limited)?|private (?:ltd\.?|limited)|limited|inc\.?|ltd\.?|llc))+$",
        "",
        raw.strip(),
    ).strip()


NAMED = {}
LABELS += """
Infosys|Infosys India|Infosys privite limited
Accenture|Accenture India
Cognizant|Cognizant India
Nagarro|Nagarro pvt limited
Google|Google inc
NPCI|National Payments Coorperation India|National Payments Corporation India
TCS|Tata Consulatnacy Services|Tata Consultancy Sevices|Tata Consultancy service (TCS)
Samsung|Samsung R&D Institute|Samsung(SRIB)
J.P. Morgan|JP Morgan Chase & Company|JP Morgan Chase
VMware|VMware Software India
Tower Research Capital|Tower Research
Citigroup|Citi
DE Shaw|D. E. Shaw India Private Limited
Zomato|Eternal Zomato
LTIMindtree|LTI Mindtree (L&T Infotech)
Walmart Labs|Walmart
Envestnet|Envestnet Yodlee India
Samsung|Samsung RD
HashedIn|HashedIn by Deloitte
EY|Ernst & Young (EY)
Citiustech
Acko
IBM
Jio
HP
F5 Networks
AT&T|att
DoorDash
Tata 1mg
Dell|Dell India
Tower Research Capital|Tower Research
J.P. Morgan|JPMorgan Chase and Co
BILL Holdings|Bill Com
NPci|National Payments Coorperation India
SAP|SAP Labs
OLA|Ola Cabs
Infosys|Infosys Pvt Limited
TCS|Tata Consultancy service
Amazon|Amazon development services
J.P. Morgan|JPMorgan Chase and Co

"""
LABELS += """
Accenture|Accenture Technology Solutions India
Infosys|Infosys India
Capgemini|Capgemini India|Capgemini Technology Services India
Cognizant|Cognizant Technology Solutions India
OLA|Ola Cabs
J.P. Morgan|J P Morgan India|Jpmorgan Chase|JPMorgan Chase And Co
J.P. Morgan|JPMorgan Chase & Company
J.P. Morgan|J P Morgan Chase & Co.
DE Shaw|The D. E. Shaw Group
VMware|VMware Software India
UnitedHealth Group|UnitedHealth Group
AT&T|AT&T COMMUNICATION SERVICES INDIA
BNY Mellon|The Bank of New York Mellon
HCL|HCLTechnology
NatWest|Natwest Group
Graviton|Graviton Research Capital
Tower Research Capital|Tower Research
HPE|Hewlett Packard Enterprise
Josh Technology|Josh Technology Group|JTG
Hudson River Trading|HRT
Samsung|Samsung R&D|Samsung RD
CitiGroup|Citi
Dell|Dell Technologies
Palantir Technologies|Palantir
LTI|L&T Infotech|LTI - Larsen & Toubro Infotech
Apollo 24/7|Apollo 24|Apollo247
Cisco|Cisco Systems
BNY Mellon|BNY Mellon India
SAP|SAP Labs|SAP Labs India
NPCI|National Payments Corporation of India|National Payments Coorperation India
Centilytics|Centilytics Intelligent Cloud Management
Newgen Software Technologies|Newgen Softwares Technology
Bonami Software|Bonami Softwares
OYO|OYO Rooms
PhonePe|PhonePe India
ADP
Dassault Systèmes|Dassault Sysetmes|Dassault Systemes
HCL|HCLTech
HCL|HCL Technologies
Cognizant|Cognizant technology pvt ltd
Samsung|Samsung R&D
TCS|Tata Consultancy Services
IBM|IBM India
Reddit
Blinkit
Razorpay
NPCI|National Payments Coorperation India
VMware
TCS
HCL
Zepto
Nykaa
Razorpay
GitHub
"""
LABELS += """
Ola Cabs|OLA
Infosys|Infosys India
Deloitte|Deloitte India
National Payments Corporation of India|NPCI|National Payments Coorperation India|National Payments Coorperation of India
PayPal|Paypal India
HPE|Hewlett Packard Enterprise
Disney+ Hotstar|Hotstar
Tower Research Capital|Tower Research
Palo Alto Networks
Samsung|Samsung RD
LTI|LTI - Larsen & Toubro Infotech
HCL|HCLTech|HCL Technologies
TCS|Tata Consultancy service (TCS)
"""
for line in LABELS.strip().splitlines():
    label, *variants = line.split("|")
    for value in [label, *variants]:
        NAMED[key(short(value))] = label


def canonical(label):
    if not label or label in IGNORE or label in TOPICS:
        return ""
    literal = short(label)
    if key(literal) in {
        "company",
        "codinground",
        "xyzcompany",
        "variouscompanies",
        "codingplatform",
        "unidentified",
        "abccompany",
        "productbased",
        "servicebasedcompany",
        "startup",
        "startupcompany",
        "productbasedcompany",
        "unknown",
        "technology",
        "others",
        "faang",
        "multiplecompanies",
        "servicebased",
        "techcompany",
        "igniteintern",
    }:
        return ""
    candidate = NAMED.get(key(literal), literal)
    if key(candidate) == "cctechcentreforcomputationaltechnologies":
        return "CCTech"
    if key(candidate) == "42gearmobilitysystems":
        return "42Gears Mobility Systems"
    return EXISTING.get(key(candidate), candidate)


def github_label(slug):
    return canonical(slug.replace("-", " ").title())
