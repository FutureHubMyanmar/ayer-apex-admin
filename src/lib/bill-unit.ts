export function billUnitError(status: string, hasActiveResident: boolean, mm = false) {
  if (!hasActiveResident) {
    return mm ? "ဒီအခန်းမှာ လက်ရှိနေထိုင်သူ မရှိပါ။" : "This unit has no active resident.";
  }
  if (status === "Available") {
    return mm ? "Available ဖြစ်နေသောအခန်းအတွက် ဘေလ်သိမ်း၍ မရပါ။ အခြားအခန်းကို ရွေးပါ။"
      : "This unit is Available. Select another unit to save the bill.";
  }
  return null;
}
