// Checked city rules for FY 2026-27 (December 2026). Shared by the page and the API functions.
export const CITIES={
 delhi:{
  name:"Delhi",body:"Municipal Corporation of Delhi (MCD)",idName:"UPIC (Unique Property Identification Code)",
  portal:"https://mcdonline.nic.in/",portalName:"mcdonline.nic.in",
  method:"Unit Area System",
  rebate:{pct:10,until:"2026-07-31",text:"10% off if the full year is paid in one go by 31 July 2026 (extended from 30 June for 2026-27)"},
  penalty:{rate:1,text:"1% a month on unpaid tax after the due date"},
  extra:["Further 30% concession for senior citizens, women, ex-servicemen and persons with disability: one self-occupied residential property, up to 200 sq m","Further 10% for DDA and CGHS flats up to 100 sq m","Group housing and online-payment incentives have also been announced for 2026-27: check the portal","NDMC (Lutyens' Delhi) and Cantonment areas have their own tax and portals"],
  chips:["What is my UPIC and where do I find it?","Late fee kitna lagega?","Do senior citizens get a discount?","How is Delhi house tax calculated?"],
  steps:["Go to mcdonline.nic.in and open Property Tax.","Log in with your mobile number or search with your UPIC (it is printed on old receipts).","Choose Actions → Pay Tax and pick financial year 2026-27.","Check the details. Choose ‘No, I want to pay’, or ‘Yes, I want to edit’ if something has changed.","Pay by UPI, card or net banking and download the receipt."],
  docs:[["To pay tax",["UPIC or old receipt","Covered area of the property (sq m) and year of construction","Colony category (A to H)"]],["To claim the 30% concession",["Proof of age (senior citizen), or ownership in a woman's name","Ex-serviceman or disability certificate, if applicable","Proof the property is self-occupied"]],["To change the owner's name (mutation)",["Registered sale deed, gift deed or will","Previous owner's tax receipts","Death certificate and legal heir documents, for inheritance","ID proof of the new owner"]]],
  sources:"MCD unit area rates and rebate terms; BankBazaar, Kotak, Landeed and Housing.com guides (2026)"
 },
 bengaluru:{
  name:"Bengaluru",body:"Greater Bengaluru Authority (GBA), which replaced BBMP in September 2025; tax is collected by five city corporations",idName:"PID or SAS application number",
  portal:"https://bbmptax.karnataka.gov.in/",portalName:"bbmptax.karnataka.gov.in",
  method:"Unit Area Value (UAV), Self-Assessment Scheme",
  rebate:{pct:5,until:"2026-05-31",text:"5% off on paying the full year in one instalment by 31 May 2026 (extended from 30 April for 2026-27)"},
  penalty:{rate:2,text:"2% a month on overdue tax; long unpaid arrears can attract heavier penalties"},
  extra:["You can also pay in two half-yearly instalments, with no rebate","The portal, zones (A to F) and UAV rates carried over unchanged for 2026-27","e-Khata can be downloaded online using your SAS Property Tax ID","24% cess (health, library and beggary cess) is added to the tax"],
  chips:["How do I download my e-Khata?","Which zone is my area in?","Can I pay in two instalments?","Tenanted flat tax kaise calculate hota hai?"],
  steps:["Go to bbmptax.karnataka.gov.in.","Enter your PID or SAS application number and fetch your details.","Check zone, built-up area and usage. Update them if anything changed.","Choose full payment (rebate window) or a half-yearly instalment.","Pay by UPI, card or net banking and download the receipt."],
  docs:[["To pay tax",["PID or SAS number (on old receipts)","Built-up area, zone and type of construction","Whether it is self-occupied or rented out"]],["For e-Khata",["SAS Property Tax ID","Sale deed and encumbrance certificate","Owner's ID proof and photo","Recent tax paid receipt"]],["To change the owner's name (Khata transfer)",["Registered sale deed","Latest tax receipt","Encumbrance certificate","Death certificate and legal heir documents, for inheritance"]]],
  sources:"BBMP Property Tax Handbook (UAV table, formula, cess); GBA announcements on the May 2026 rebate extension"
 },
 mumbai:{
  name:"Mumbai",body:"Brihanmumbai Municipal Corporation (BMC / MCGM)",idName:"Property account number",
  portal:"https://ptaxportal.mcgm.gov.in/",portalName:"ptaxportal.mcgm.gov.in",
  method:"Capital Value System",
  rebate:null,
  due:"2026-06-30",
  penalty:{rate:2,text:"2% a month on unpaid tax after the due date"},
  extra:["Homes up to 500 sq ft carpet area are exempt from property tax (since 2022)","Some 501–700 sq ft homes get a 60% concession: check your bill","BMC passed a proposal in March 2026 to exempt homes up to 700 sq ft. It needs Maharashtra government approval; as of November 2026 it was not yet notified","Bills are half-yearly (June and December)"],
  chips:["My flat is 480 sq ft. Do I pay anything?","What is the 700 sq ft waiver status?","Bill nahi mila, kaise pay karun?","How is the capital value worked out?"],
  steps:["Go to ptaxportal.mcgm.gov.in.","Enter your property account number (on your bill) and the captcha.","Check the bill amount and any arrears.","Choose Pay Now and pay by UPI, card or net banking.","Download the receipt and keep it with your society records."],
  docs:[["To pay tax",["Property account number (on the bill)","Carpet area of the flat","Last paid bill"]],["To claim the 500 sq ft exemption",["Proof of carpet area (agreement or occupancy certificate)","Proof the unit is residential","Usually applied automatically: check that your bill shows nil general tax"]],["To change the owner's name",["Registered sale agreement or deed","Society NOC and share certificate","Latest tax receipt","Death certificate and legal heir documents, for inheritance"]]],
  sources:"BMC portal; BankBazaar, ClearTax, Free Press Journal and Homebazaar (Nov 2026) on the 500 and 700 sq ft rules"
 }
};
export const LANG={en:["English","en"],hi:["Hindi (Devanagari script)","hi"],mr:["Marathi (Devanagari script)","mr"],kn:["Kannada (Kannada script)","kn"],hinglish:["Hinglish (Hindi in Roman script mixed with English)","hi"]};

export const today=()=>{const d=new Date(new Date().toLocaleString("en-US",{timeZone:"Asia/Kolkata"}));return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
export const parseD=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
export const fmtD=s=>parseD(s).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"});
export function status(c){
 const t=today();
 if(c.rebate){
  const u=parseD(c.rebate.until);
  return t<=u?`Rebate open: pay the full year by ${fmtD(c.rebate.until)} to save ${c.rebate.pct}%.`:`The 2026-27 rebate window closed on ${fmtD(c.rebate.until)}. Pay now to stop penalty growing. The next window usually opens in April.`;
 }
 const u=parseD(c.due);
 return t<=u?`Due by ${fmtD(c.due)}.`:`The first-half due date (${fmtD(c.due)}) has passed. Unpaid bills attract 2% a month.`;
}
