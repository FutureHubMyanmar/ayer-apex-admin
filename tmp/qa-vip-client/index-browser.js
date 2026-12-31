
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.CounterScalarFieldEnum = {
  key: 'key',
  value: 'value'
};

exports.Prisma.SettingScalarFieldEnum = {
  key: 'key',
  value: 'value',
  updatedAt: 'updatedAt'
};

exports.Prisma.EvChargingBillScalarFieldEnum = {
  id: 'id',
  chargingNo: 'chargingNo',
  resident: 'resident',
  vehicleNo: 'vehicleNo',
  chargerNo: 'chargerNo',
  startTime: 'startTime',
  endTime: 'endTime',
  energy: 'energy',
  amount: 'amount',
  paymentMethod: 'paymentMethod',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StoredFileScalarFieldEnum = {
  id: 'id',
  name: 'name',
  mimeType: 'mimeType',
  size: 'size',
  data: 'data',
  isUnitInteriorModel: 'isUnitInteriorModel',
  createdAt: 'createdAt'
};

exports.Prisma.RoleScalarFieldEnum = {
  hiddenSidebar: 'hiddenSidebar',
  profileKind: 'profileKind',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  permissions: 'permissions',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  code: 'code',
  email: 'email',
  name: 'name',
  password: 'password',
  roleId: 'roleId',
  status: 'status',
  lastLogin: 'lastLogin',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AccessLogScalarFieldEnum = {
  id: 'id',
  code: 'code',
  userName: 'userName',
  action: 'action',
  ipAddress: 'ipAddress',
  status: 'status',
  timestamp: 'timestamp'
};

exports.Prisma.CustomColumnScalarFieldEnum = {
  field: 'field',
  name: 'name',
  type: 'type'
};

exports.Prisma.UnitTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  size: 'size',
  rooms: 'rooms',
  price: 'price',
  color: 'color',
  isServiceApartment: 'isServiceApartment',
  isOffice: 'isOffice',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ResidentTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StaffTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PaymentMethodScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  type: 'type',
  account: 'account',
  logo: 'logo',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PaymentTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UtilityBillTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  unit: 'unit',
  rate: 'rate',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RequestTypeScalarFieldEnum = {
  customFields: 'customFields',
  id: 'id',
  code: 'code',
  name: 'name',
  description: 'description',
  category: 'category',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BuildingScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  address: 'address',
  manager: 'manager',
  constructionYear: 'constructionYear',
  status: 'status',
  color: 'color',
  layoutCols: 'layoutCols',
  layoutRows: 'layoutRows',
  floorHeight: 'floorHeight',
  modelFileId: 'modelFileId',
  modelScale: 'modelScale',
  modelKind: 'modelKind',
  modelOverlay: 'modelOverlay',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.FloorScalarFieldEnum = {
  id: 'id',
  code: 'code',
  buildingId: 'buildingId',
  name: 'name',
  level: 'level',
  type: 'type',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UnitScalarFieldEnum = {
  masterValues: 'masterValues',
  id: 'id',
  code: 'code',
  unitNumber: 'unitNumber',
  buildingId: 'buildingId',
  floorId: 'floorId',
  unitTypeId: 'unitTypeId',
  bedrooms: 'bedrooms',
  bathrooms: 'bathrooms',
  size: 'size',
  status: 'status',
  monthlyFee: 'monthlyFee',
  interiorModelFileId: 'interiorModelFileId',
  layoutX: 'layoutX',
  layoutY: 'layoutY',
  layoutW: 'layoutW',
  layoutD: 'layoutD',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.FacilityScalarFieldEnum = {
  bookingCustomFields: 'bookingCustomFields',
  bookingPrice: 'bookingPrice',
  id: 'id',
  code: 'code',
  name: 'name',
  location: 'location',
  status: 'status',
  openingTime: 'openingTime',
  closeTime: 'closeTime',
  capacity: 'capacity',
  remark: 'remark',
  color: 'color',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ResidentScalarFieldEnum = {
  masterValues: 'masterValues',
  userId: 'userId',
  roleId: 'roleId',
  id: 'id',
  code: 'code',
  name: 'name',
  unitId: 'unitId',
  residentTypeId: 'residentTypeId',
  phone: 'phone',
  email: 'email',
  nrc: 'nrc',
  moveInDate: 'moveInDate',
  moveOutDate: 'moveOutDate',
  status: 'status',
  appPassword: 'appPassword',
  lastAppLogin: 'lastAppLogin',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ResidentDoorCredentialScalarFieldEnum = {
  id: 'id',
  residentId: 'residentId',
  serverOrigin: 'serverOrigin',
  orgIndexCode: 'orgIndexCode',
  personCode: 'personCode',
  cardNo: 'cardNo',
  personId: 'personId',
  status: 'status',
  nextAttemptAt: 'nextAttemptAt',
  validFrom: 'validFrom',
  validTo: 'validTo',
  encryptedImage: 'encryptedImage',
  imageContentType: 'imageContentType'
};

exports.Prisma.FamilyMemberScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  relation: 'relation',
  residentId: 'residentId',
  age: 'age',
  phone: 'phone',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.MoveRequestScalarFieldEnum = {
  wasApproved: 'wasApproved',
  id: 'id',
  code: 'code',
  type: 'type',
  residentName: 'residentName',
  phone: 'phone',
  unitId: 'unitId',
  date: 'date',
  remark: 'remark',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.InvoiceScalarFieldEnum = {
  id: 'id',
  code: 'code',
  unitId: 'unitId',
  residentId: 'residentId',
  issueDate: 'issueDate',
  dueDate: 'dueDate',
  amount: 'amount',
  status: 'status',
  note: 'note',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.InvoiceItemScalarFieldEnum = {
  id: 'id',
  sourceKey: 'sourceKey',
  invoiceId: 'invoiceId',
  description: 'description',
  quantity: 'quantity',
  unitPrice: 'unitPrice'
};

exports.Prisma.MaintenanceFeeScalarFieldEnum = {
  id: 'id',
  code: 'code',
  unitId: 'unitId',
  amount: 'amount',
  month: 'month',
  dueDate: 'dueDate',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UtilityBillScalarFieldEnum = {
  masterValues: 'masterValues',
  id: 'id',
  code: 'code',
  typeId: 'typeId',
  unitId: 'unitId',
  reading: 'reading',
  amount: 'amount',
  month: 'month',
  dueDate: 'dueDate',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.LateFeeScalarFieldEnum = {
  id: 'id',
  code: 'code',
  invoiceId: 'invoiceId',
  amount: 'amount',
  daysLate: 'daysLate',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PaymentScalarFieldEnum = {
  masterValues: 'masterValues',
  paymentTypeId: 'paymentTypeId',
  customValues: 'customValues',
  fromMobile: 'fromMobile',
  id: 'id',
  code: 'code',
  invoiceId: 'invoiceId',
  maintenanceFeeId: 'maintenanceFeeId',
  utilityBillId: 'utilityBillId',
  receiptId: 'receiptId',
  note: 'note',
  residentId: 'residentId',
  paymentMethodId: 'paymentMethodId',
  amount: 'amount',
  date: 'date',
  reference: 'reference',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DemoPaymentSessionScalarFieldEnum = {
  id: 'id',
  tokenHash: 'tokenHash',
  residentId: 'residentId',
  unitId: 'unitId',
  kind: 'kind',
  billId: 'billId',
  amount: 'amount',
  status: 'status',
  phone: 'phone',
  otpHash: 'otpHash',
  otpExpiresAt: 'otpExpiresAt',
  otpRequestedAt: 'otpRequestedAt',
  attempts: 'attempts',
  paymentId: 'paymentId',
  expiresAt: 'expiresAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RefundScalarFieldEnum = {
  wasApproved: 'wasApproved',
  id: 'id',
  code: 'code',
  unitId: 'unitId',
  residentId: 'residentId',
  amount: 'amount',
  reason: 'reason',
  date: 'date',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ExpenseScalarFieldEnum = {
  wasApproved: 'wasApproved',
  id: 'id',
  code: 'code',
  category: 'category',
  description: 'description',
  vendor: 'vendor',
  amount: 'amount',
  date: 'date',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.FinancialReportScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  type: 'type',
  periodStart: 'periodStart',
  periodEnd: 'periodEnd',
  generatedBy: 'generatedBy',
  date: 'date',
  status: 'status',
  summary: 'summary',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TechnicianScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  specialty: 'specialty',
  phone: 'phone',
  mobileStaffId: 'mobileStaffId',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VipIdentityScalarFieldEnum = {
  id: 'id',
  code: 'code',
  type: 'type',
  identifier: 'identifier',
  displayName: 'displayName',
  active: 'active',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VipVisitorScalarFieldEnum = {
  id: 'id',
  host: 'host',
  createdAt: 'createdAt',
  priority: 'priority',
  staffId: 'staffId',
  code: 'code',
  vipIdentityId: 'vipIdentityId',
  unitId: 'unitId',
  description: 'description',
  status: 'status',
  registeredAt: 'registeredAt',
  approvedAt: 'approvedAt',
  wasPickedUp: 'wasPickedUp'
};

exports.Prisma.VisitorImageImportScalarFieldEnum = {
  imageBase64: 'imageBase64',
  path: 'path',
  requestId: 'requestId',
  fileName: 'fileName'
};

exports.Prisma.MaintenanceRequestScalarFieldEnum = {
  requestTypeId: 'requestTypeId',
  customValues: 'customValues',
  vipIdentityId: 'vipIdentityId',
  id: 'id',
  code: 'code',
  unitId: 'unitId',
  technicianId: 'technicianId',
  staffId: 'staffId',
  category: 'category',
  description: 'description',
  priority: 'priority',
  status: 'status',
  date: 'date',
  cost: 'cost',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  approvedAt: 'approvedAt',
  categories: 'categories'
};

exports.Prisma.ParkingArrivalScalarFieldEnum = {
  id: 'id',
  code: 'code',
  plateNumber: 'plateNumber',
  arrivedAt: 'arrivedAt',
  createdAt: 'createdAt',
  path: 'path',
  fileName: 'fileName',
  imageBase64: 'imageBase64',
  legacyVisit: 'legacyVisit'
};

exports.Prisma.WorkOrderScalarFieldEnum = {
  parkingId: 'parkingId',
  vipId: 'vipId',
  startPhoto: 'startPhoto',
  completionPhoto: 'completionPhoto',
  id: 'id',
  code: 'code',
  task: 'task',
  location: 'location',
  priority: 'priority',
  date: 'date',
  status: 'status',
  technicianId: 'technicianId',
  requestId: 'requestId',
  category: 'category',
  staffId: 'staffId',
  department: 'department',
  followUpOfId: 'followUpOfId',
  complaintReason: 'complaintReason',
  cost: 'cost',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WorkOrderAssigneeScalarFieldEnum = {
  workOrderId: 'workOrderId',
  staffId: 'staffId'
};

exports.Prisma.PreventiveTaskScalarFieldEnum = {
  id: 'id',
  code: 'code',
  equipment: 'equipment',
  location: 'location',
  frequency: 'frequency',
  nextDue: 'nextDue',
  lastService: 'lastService',
  assignedTo: 'assignedTo',
  checklist: 'checklist',
  status: 'status',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ComplaintScalarFieldEnum = {
  id: 'id',
  code: 'code',
  residentId: 'residentId',
  unitId: 'unitId',
  subject: 'subject',
  description: 'description',
  date: 'date',
  status: 'status',
  response: 'response',
  respondedAt: 'respondedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ParkingSlotScalarFieldEnum = {
  id: 'id',
  code: 'code',
  zone: 'zone',
  type: 'type',
  status: 'status',
  unitId: 'unitId',
  monthlyFee: 'monthlyFee',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VehicleScalarFieldEnum = {
  id: 'id',
  code: 'code',
  ownerName: 'ownerName',
  role: 'role',
  unitId: 'unitId',
  plateNumber: 'plateNumber',
  model: 'model',
  slotId: 'slotId',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.GuestParkingScalarFieldEnum = {
  id: 'id',
  code: 'code',
  guestName: 'guestName',
  hostUnitId: 'hostUnitId',
  plateNumber: 'plateNumber',
  slot: 'slot',
  arrival: 'arrival',
  departure: 'departure',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ParkingFeeScalarFieldEnum = {
  workOrderId: 'workOrderId',
  plateNumber: 'plateNumber',
  recordedBy: 'recordedBy',
  arrivedAt: 'arrivedAt',
  id: 'id',
  code: 'code',
  vehicleId: 'vehicleId',
  slotId: 'slotId',
  type: 'type',
  amount: 'amount',
  date: 'date',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VisitorScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  phone: 'phone',
  unitId: 'unitId',
  type: 'type',
  purpose: 'purpose',
  idType: 'idType',
  idNumber: 'idNumber',
  checkIn: 'checkIn',
  expectedOut: 'expectedOut',
  checkOut: 'checkOut',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VisitorPassScalarFieldEnum = {
  id: 'id',
  code: 'code',
  visitorName: 'visitorName',
  phone: 'phone',
  hostUnitId: 'hostUnitId',
  invitedByResidentId: 'invitedByResidentId',
  vehicleNo: 'vehicleNo',
  purpose: 'purpose',
  validFrom: 'validFrom',
  validTo: 'validTo',
  type: 'type',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VisitorDoorCredentialScalarFieldEnum = {
  id: 'id',
  passId: 'passId',
  serverOrigin: 'serverOrigin',
  accessLevelId: 'accessLevelId',
  accessLevelName: 'accessLevelName',
  visitorGroup: 'visitorGroup',
  status: 'status',
  validTo: 'validTo',
  nextAttemptAt: 'nextAttemptAt',
  appointmentId: 'appointmentId',
  visitorId: 'visitorId',
  personOrgIndexCode: 'personOrgIndexCode',
  personCode: 'personCode',
  personCardNo: 'personCardNo',
  personId: 'personId',
  personVehicleId: 'personVehicleId',
  personVehiclePlate: 'personVehiclePlate',
  personVehicleGroupId: 'personVehicleGroupId',
  vehicleSyncPending: 'vehicleSyncPending',
  vehicleNextAttemptAt: 'vehicleNextAttemptAt',
  encryptedImage: 'encryptedImage',
  imageContentType: 'imageContentType'
};

exports.Prisma.DeliveryScalarFieldEnum = {
  id: 'id',
  code: 'code',
  company: 'company',
  driverName: 'driverName',
  phone: 'phone',
  recipientName: 'recipientName',
  gate: 'gate',
  unitId: 'unitId',
  item: 'item',
  arrival: 'arrival',
  departure: 'departure',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VisitorApprovalScalarFieldEnum = {
  id: 'id',
  code: 'code',
  visitorName: 'visitorName',
  hostUnitId: 'hostUnitId',
  gate: 'gate',
  purpose: 'purpose',
  notes: 'notes',
  securityOfficer: 'securityOfficer',
  requestedAt: 'requestedAt',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AmenityScalarFieldEnum = {
  bookingCustomFields: 'bookingCustomFields',
  bookingPrice: 'bookingPrice',
  id: 'id',
  code: 'code',
  title: 'title',
  description: 'description',
  image: 'image',
  location: 'location',
  type: 'type',
  rules: 'rules',
  status: 'status',
  capacity: 'capacity',
  schedule: 'schedule',
  icon: 'icon',
  color: 'color',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AmenityBookingScalarFieldEnum = {
  wasApproved: 'wasApproved',
  masterValues: 'masterValues',
  amenityId: 'amenityId',
  amount: 'amount',
  id: 'id',
  code: 'code',
  kind: 'kind',
  residentId: 'residentId',
  unitId: 'unitId',
  startAt: 'startAt',
  endAt: 'endAt',
  guests: 'guests',
  trainer: 'trainer',
  room: 'room',
  note: 'note',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BookingBillScalarFieldEnum = {
  hourlyRate: 'hourlyRate',
  startAt: 'startAt',
  endAt: 'endAt',
  bookingId: 'bookingId',
  code: 'code',
  issuedAt: 'issuedAt'
};

exports.Prisma.AnnouncementScalarFieldEnum = {
  id: 'id',
  code: 'code',
  title: 'title',
  content: 'content',
  priority: 'priority',
  date: 'date',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.NoticeScalarFieldEnum = {
  id: 'id',
  code: 'code',
  title: 'title',
  content: 'content',
  audience: 'audience',
  date: 'date',
  expiresAt: 'expiresAt',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BroadcastScalarFieldEnum = {
  id: 'id',
  code: 'code',
  title: 'title',
  message: 'message',
  channel: 'channel',
  audience: 'audience',
  sentAt: 'sentAt',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.FeedbackScalarFieldEnum = {
  id: 'id',
  code: 'code',
  residentId: 'residentId',
  unitId: 'unitId',
  subject: 'subject',
  message: 'message',
  date: 'date',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StaffScalarFieldEnum = {
  masterValues: 'masterValues',
  roleId: 'roleId',
  id: 'id',
  code: 'code',
  userId: 'userId',
  name: 'name',
  mobilePassword: 'mobilePassword',
  lastMobileLogin: 'lastMobileLogin',
  mobileLogoutAt: 'mobileLogoutAt',
  email: 'email',
  phone: 'phone',
  staffTypeId: 'staffTypeId',
  position: 'position',
  department: 'department',
  joinDate: 'joinDate',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.StaffFcmTokenScalarFieldEnum = {
  staffId: 'staffId',
  token: 'token',
  platform: 'platform',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RequestEmailDeliveryScalarFieldEnum = {
  requestId: 'requestId',
  userId: 'userId',
  status: 'status',
  attempts: 'attempts',
  nextAttemptAt: 'nextAttemptAt',
  createdAt: 'createdAt',
  sentAt: 'sentAt'
};

exports.Prisma.BookingEmailDeliveryScalarFieldEnum = {
  bookingId: 'bookingId',
  userId: 'userId',
  status: 'status',
  attempts: 'attempts',
  nextAttemptAt: 'nextAttemptAt',
  createdAt: 'createdAt',
  sentAt: 'sentAt'
};

exports.Prisma.VisitorEmailDeliveryScalarFieldEnum = {
  passId: 'passId',
  userId: 'userId',
  status: 'status',
  attempts: 'attempts',
  nextAttemptAt: 'nextAttemptAt',
  createdAt: 'createdAt',
  sentAt: 'sentAt'
};

exports.Prisma.VisitorApprovalEmailDeliveryScalarFieldEnum = {
  approvalId: 'approvalId',
  userId: 'userId',
  status: 'status',
  attempts: 'attempts',
  nextAttemptAt: 'nextAttemptAt',
  createdAt: 'createdAt',
  sentAt: 'sentAt'
};

exports.Prisma.InvoiceEmailDeliveryScalarFieldEnum = {
  invoiceId: 'invoiceId',
  paymentId: 'paymentId',
  userId: 'userId',
  status: 'status',
  attempts: 'attempts',
  nextAttemptAt: 'nextAttemptAt',
  createdAt: 'createdAt',
  sentAt: 'sentAt'
};

exports.Prisma.PushDeliveryScalarFieldEnum = {
  id: 'id',
  staffId: 'staffId',
  title: 'title',
  body: 'body',
  data: 'data',
  status: 'status',
  attempts: 'attempts',
  nextAttemptAt: 'nextAttemptAt',
  lockedAt: 'lockedAt',
  leaseToken: 'leaseToken',
  createdAt: 'createdAt',
  sentAt: 'sentAt'
};

exports.Prisma.NotificationScalarFieldEnum = {
  parkingId: 'parkingId',
  vipId: 'vipId',
  id: 'id',
  code: 'code',
  userId: 'userId',
  staffId: 'staffId',
  requestId: 'requestId',
  title: 'title',
  message: 'message',
  type: 'type',
  readAt: 'readAt',
  createdAt: 'createdAt'
};

exports.Prisma.AttendanceScalarFieldEnum = {
  id: 'id',
  code: 'code',
  staffId: 'staffId',
  date: 'date',
  checkIn: 'checkIn',
  checkOut: 'checkOut',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ShiftScalarFieldEnum = {
  id: 'id',
  code: 'code',
  staffId: 'staffId',
  date: 'date',
  startTime: 'startTime',
  endTime: 'endTime',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentScalarFieldEnum = {
  masterValues: 'masterValues',
  id: 'id',
  code: 'code',
  name: 'name',
  documentTypeId: 'documentTypeId',
  date: 'date',
  status: 'status',
  remark: 'remark',
  fileId: 'fileId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PanoramaScalarFieldEnum = {
  id: 'id',
  code: 'code',
  title: 'title',
  description: 'description',
  fileId: 'fileId',
  unitId: 'unitId',
  buildingId: 'buildingId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AquaraHubScalarFieldEnum = {
  id: 'id',
  code: 'code',
  name: 'name',
  model: 'model',
  nodeId: 'nodeId',
  condoUnitId: 'condoUnitId',
  status: 'status',
  commissionedAt: 'commissionedAt',
  lastSeenAt: 'lastSeenAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AquaraDeviceScalarFieldEnum = {
  id: 'id',
  code: 'code',
  hubId: 'hubId',
  condoUnitId: 'condoUnitId',
  name: 'name',
  icon: 'icon',
  mobileGroup: 'mobileGroup',
  mobileRoom: 'mobileRoom',
  showOnMobile: 'showOnMobile',
  endpointId: 'endpointId',
  sourceName: 'sourceName',
  parentEndpointId: 'parentEndpointId',
  uniqueId: 'uniqueId',
  supportsOnOff: 'supportsOnOff',
  available: 'available',
  cooling: 'cooling',
  cooling16SceneId: 'cooling16SceneId',
  desiredState: 'desiredState',
  reportedState: 'reportedState',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AquaraCommandLogScalarFieldEnum = {
  id: 'id',
  hubId: 'hubId',
  deviceId: 'deviceId',
  deviceName: 'deviceName',
  residentId: 'residentId',
  userId: 'userId',
  requestId: 'requestId',
  requestKey: 'requestKey',
  command: 'command',
  coolingCommand: 'coolingCommand',
  reportedCooling: 'reportedCooling',
  result: 'result',
  errorMessage: 'errorMessage',
  reportedState: 'reportedState',
  executedAt: 'executedAt',
  completedAt: 'completedAt'
};

exports.Prisma.ConfiguredModuleScalarFieldEnum = {
  id: 'id',
  version: 'version',
  draft: 'draft',
  published: 'published'
};

exports.Prisma.ConfiguredRecordScalarFieldEnum = {
  id: 'id',
  moduleId: 'moduleId',
  ownerId: 'ownerId',
  department: 'department',
  state: 'state',
  values: 'values',
  version: 'version',
  createdAt: 'createdAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.JsonNullValueInput = {
  JsonNull: Prisma.JsonNull
};

exports.Prisma.NullableJsonNullValueInput = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull
};

exports.Prisma.QueryMode = {
  default: 'default',
  insensitive: 'insensitive'
};

exports.Prisma.JsonNullValueFilter = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull,
  AnyNull: Prisma.AnyNull
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};
exports.VipIdentityType = exports.$Enums.VipIdentityType = {
  FACE: 'FACE',
  ALPR: 'ALPR'
};

exports.Prisma.ModelName = {
  Counter: 'Counter',
  Setting: 'Setting',
  EvChargingBill: 'EvChargingBill',
  StoredFile: 'StoredFile',
  Role: 'Role',
  User: 'User',
  AccessLog: 'AccessLog',
  CustomColumn: 'CustomColumn',
  UnitType: 'UnitType',
  ResidentType: 'ResidentType',
  StaffType: 'StaffType',
  DocumentType: 'DocumentType',
  PaymentMethod: 'PaymentMethod',
  PaymentType: 'PaymentType',
  UtilityBillType: 'UtilityBillType',
  RequestType: 'RequestType',
  Building: 'Building',
  Floor: 'Floor',
  Unit: 'Unit',
  Facility: 'Facility',
  Resident: 'Resident',
  ResidentDoorCredential: 'ResidentDoorCredential',
  FamilyMember: 'FamilyMember',
  MoveRequest: 'MoveRequest',
  Invoice: 'Invoice',
  InvoiceItem: 'InvoiceItem',
  MaintenanceFee: 'MaintenanceFee',
  UtilityBill: 'UtilityBill',
  LateFee: 'LateFee',
  Payment: 'Payment',
  DemoPaymentSession: 'DemoPaymentSession',
  Refund: 'Refund',
  Expense: 'Expense',
  FinancialReport: 'FinancialReport',
  Technician: 'Technician',
  VipIdentity: 'VipIdentity',
  VipVisitor: 'VipVisitor',
  VisitorImageImport: 'VisitorImageImport',
  MaintenanceRequest: 'MaintenanceRequest',
  ParkingArrival: 'ParkingArrival',
  WorkOrder: 'WorkOrder',
  WorkOrderAssignee: 'WorkOrderAssignee',
  PreventiveTask: 'PreventiveTask',
  Complaint: 'Complaint',
  ParkingSlot: 'ParkingSlot',
  Vehicle: 'Vehicle',
  GuestParking: 'GuestParking',
  ParkingFee: 'ParkingFee',
  Visitor: 'Visitor',
  VisitorPass: 'VisitorPass',
  VisitorDoorCredential: 'VisitorDoorCredential',
  Delivery: 'Delivery',
  VisitorApproval: 'VisitorApproval',
  Amenity: 'Amenity',
  AmenityBooking: 'AmenityBooking',
  BookingBill: 'BookingBill',
  Announcement: 'Announcement',
  Notice: 'Notice',
  Broadcast: 'Broadcast',
  Feedback: 'Feedback',
  Staff: 'Staff',
  StaffFcmToken: 'StaffFcmToken',
  RequestEmailDelivery: 'RequestEmailDelivery',
  BookingEmailDelivery: 'BookingEmailDelivery',
  VisitorEmailDelivery: 'VisitorEmailDelivery',
  VisitorApprovalEmailDelivery: 'VisitorApprovalEmailDelivery',
  InvoiceEmailDelivery: 'InvoiceEmailDelivery',
  PushDelivery: 'PushDelivery',
  Notification: 'Notification',
  Attendance: 'Attendance',
  Shift: 'Shift',
  Document: 'Document',
  Panorama: 'Panorama',
  AquaraHub: 'AquaraHub',
  AquaraDevice: 'AquaraDevice',
  AquaraCommandLog: 'AquaraCommandLog',
  ConfiguredModule: 'ConfiguredModule',
  ConfiguredRecord: 'ConfiguredRecord'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
