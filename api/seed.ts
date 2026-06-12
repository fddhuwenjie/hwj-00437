import {
  store,
  addProduct,
  addProcessRecord,
  addInspectionReport,
  addAlert,
  addTemperatureRecord,
  findOrCreateOriginGroup,
  addBatchToOriginGroup,
  updateProduct,
} from './store/index.js'
import type {
  Product,
  ProcessRecord,
  InspectionReport,
  InspectionItem,
  ProcessStage,
} from './types.js'
import { PROCESS_STAGES } from './types.js'
import {
  calculateRecordHash,
  generateId,
  generateBatchNumber,
} from './utils/hash.js'
import type { TemperatureRecord } from './types.js'
import { TEMPERATURE_THRESHOLDS } from './types.js'

function createSeedProduct(overrides: Partial<Product> & { category: string; harvestDate: string }): Product {
  const batchNumber = generateBatchNumber(overrides.category, overrides.harvestDate)
  return {
    id: generateId(),
    batchNumber,
    name: overrides.category,
    category: overrides.category as Product['category'],
    farmName: overrides.farmName || '绿野农场',
    farmAddress: overrides.farmAddress || '山东省潍坊市寿光市蔬菜产业园A区',
    farmingMethod: overrides.farmingMethod || '绿色',
    sowDate: overrides.sowDate || '2025-03-15',
    harvestDate: overrides.harvestDate,
    shelfLifeDays: overrides.shelfLifeDays || 30,
    quantity: overrides.quantity || 500,
    unit: overrides.unit || 'kg',
    manager: overrides.manager || '张农夫',
    managerPhone: overrides.managerPhone || '13800138001',
    description: overrides.description,
    createdAt: new Date(overrides.harvestDate).toISOString(),
    isBlocked: overrides.isBlocked ?? false,
    blockReason: overrides.blockReason,
    isRecalled: overrides.isRecalled ?? false,
    recallReason: overrides.recallReason,
    recallDate: overrides.recallDate,
  }
}

function createProcessRecord(
  batchNumber: string,
  stage: ProcessStage,
  dateOffset: number,
  baseDate: string,
  operator: string,
  location: string,
  options: { photoUrl?: string; remarks?: string; temperature?: number } = {},
  previousHash: string = '0'
): ProcessRecord {
  const operateTime = new Date(new Date(baseDate).getTime() + dateOffset * 24 * 60 * 60 * 1000).toISOString()
  const hash = calculateRecordHash(batchNumber, stage, operateTime, operator, location, previousHash)
  return {
    id: generateId(),
    batchNumber,
    stage,
    operateTime,
    operator,
    location,
    photoUrl: options.photoUrl,
    remarks: options.remarks,
    temperature: options.temperature,
    previousHash,
    hash,
  }
}

export function initSeedData(): void {
  if (store.products.length > 0) return

  // ========== 批次1：西红柿 - 完整流转链，合格 ==========
  const tomatoProduct = createSeedProduct({
    category: '西红柿',
    harvestDate: '2026-05-20',
    farmName: '绿野农场',
    farmAddress: '山东省潍坊市寿光市蔬菜产业园A区',
    farmingMethod: '有机',
    sowDate: '2026-03-01',
    quantity: 800,
    manager: '张建国',
    managerPhone: '13800138001',
    shelfLifeDays: 15,
  })
  addProduct(tomatoProduct)

  let prevHash = '0'
  const tomatoStages: { stage: ProcessStage; offset: number; operator: string; location: string; photo: string; remarks: string; temp?: number }[] = [
    { stage: '种植', offset: -80, operator: '张建国', location: '绿野农场A3大棚', photo: 'https://images.unsplash.com/photo-1592841200221-a6898f307baa?w=400', remarks: '定植完成，株距40cm' },
    { stage: '采收', offset: 0, operator: '李秋收', location: '绿野农场A3大棚', photo: 'https://images.unsplash.com/photo-1546470427-227c7369a9b1?w=400', remarks: '成熟度90%以上，色泽鲜红' },
    { stage: '检测', offset: 0.2, operator: '王质检', location: '农产品检测中心', photo: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=400', remarks: '快速检测通过，送样复检' },
    { stage: '包装', offset: 1, operator: '赵包装', location: '绿野农场包装车间', photo: 'https://images.unsplash.com/photo-1607301406259-dfb4959ee865?w=400', remarks: '5kg/箱，共160箱' },
    { stage: '运输', offset: 2, operator: '刘司机', location: '冷链运输车鲁G-88888', photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400', remarks: '冷链运输，全程温控', temp: 4 },
    { stage: '入库', offset: 3, operator: '仓管陈', location: '潍坊中心冷库B区', photo: 'https://images.unsplash.com/photo-1553413077-190dd305871c?w=400', remarks: '库位B-023，温度3°C' },
    { stage: '上架', offset: 5, operator: '店员孙', location: '银座超市潍坊店蔬果区', photo: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400', remarks: '促销价6.8元/斤' },
  ]
  tomatoStages.forEach(s => {
    const record = createProcessRecord(tomatoProduct.batchNumber, s.stage, s.offset, '2026-05-20', s.operator, s.location, { photoUrl: s.photo, remarks: s.remarks, temperature: s.temp }, prevHash)
    addProcessRecord(record)
    prevHash = record.hash
  })

  const tomatoItems: InspectionItem[] = [
    { name: '敌敌畏', category: '农残', value: 0.01, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '乐果', category: '农残', value: 0, standard: '≤0.02', unit: 'mg/kg', isQualified: true },
    { name: '铅(Pb)', category: '重金属', value: 0.08, standard: '≤0.1', unit: 'mg/kg', isQualified: true },
    { name: '镉(Cd)', category: '重金属', value: 0.03, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '大肠菌群', category: '微生物', value: 80, standard: '≤100', unit: 'CFU/g', isQualified: true },
  ]
  addInspectionReport({
    id: generateId(),
    batchNumber: tomatoProduct.batchNumber,
    agency: '潍坊市农产品质量检测中心',
    inspector: '王质检',
    inspectDate: '2026-05-21',
    items: tomatoItems,
    overallQualified: true,
  })

  // ========== 批次2：草莓 - 完整流转链，合格 ==========
  const strawberryProduct = createSeedProduct({
    category: '草莓',
    harvestDate: '2026-05-25',
    farmName: '莓好时光农场',
    farmAddress: '江苏省南京市溧水区白马镇草莓种植基地',
    farmingMethod: '有机',
    sowDate: '2025-09-10',
    quantity: 300,
    manager: '钱莓农',
    managerPhone: '13900139002',
    shelfLifeDays: 7,
  })
  addProduct(strawberryProduct)

  prevHash = '0'
  const strawberryStages: { stage: ProcessStage; offset: number; operator: string; location: string; photo: string; remarks: string; temp?: number }[] = [
    { stage: '种植', offset: -255, operator: '钱莓农', location: '莓好时光3号大棚', photo: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400', remarks: '品种：红颜' },
    { stage: '采收', offset: 0, operator: '孙采莓', location: '莓好时光3号大棚', photo: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=400', remarks: '清晨带露采收，分级挑选' },
    { stage: '检测', offset: 0.15, operator: '周检测', location: '溧水农检站', photo: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=400', remarks: '农残检测合格' },
    { stage: '包装', offset: 0.5, operator: '吴包装', location: '莓好时光包装车间', photo: 'https://images.unsplash.com/photo-1587393855524-087f83d95bc9?w=400', remarks: '泡沫盒+冰袋，2斤/盒' },
    { stage: '运输', offset: 1, operator: '郑司机', location: '冷链车苏A-66666', photo: 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=400', remarks: '全程冷链配送', temp: 2 },
    { stage: '入库', offset: 1.5, operator: '仓管冯', location: '南京生鲜配送中心冷库', photo: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=400', remarks: '冷藏库2-4°C区' },
    { stage: '上架', offset: 2, operator: '店员陈', location: '盒马鲜生南京店', photo: 'https://images.unsplash.com/photo-1515778767554-42d2b0c8a6ac?w=400', remarks: '精品水果区，29.9元/盒' },
  ]
  strawberryStages.forEach(s => {
    const record = createProcessRecord(strawberryProduct.batchNumber, s.stage, s.offset, '2026-05-25', s.operator, s.location, { photoUrl: s.photo, remarks: s.remarks, temperature: s.temp }, prevHash)
    addProcessRecord(record)
    prevHash = record.hash
  })

  const strawberryItems: InspectionItem[] = [
    { name: '敌敌畏', category: '农残', value: 0, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '毒死蜱', category: '农残', value: 0.005, standard: '≤0.01', unit: 'mg/kg', isQualified: true },
    { name: '铅(Pb)', category: '重金属', value: 0.05, standard: '≤0.1', unit: 'mg/kg', isQualified: true },
    { name: '菌落总数', category: '微生物', value: 500, standard: '≤1000', unit: 'CFU/g', isQualified: true },
    { name: '霉菌', category: '微生物', value: 30, standard: '≤50', unit: 'CFU/g', isQualified: true },
  ]
  addInspectionReport({
    id: generateId(),
    batchNumber: strawberryProduct.batchNumber,
    agency: '南京市溧水区农产品检测站',
    inspector: '周检测',
    inspectDate: '2026-05-25',
    items: strawberryItems,
    overallQualified: true,
  })

  // ========== 批次3：大米 - 完整流转链，合格 ==========
  const riceProduct = createSeedProduct({
    category: '大米',
    harvestDate: '2026-05-15',
    farmName: '五常稻花香种植合作社',
    farmAddress: '黑龙江省哈尔滨市五常市民乐朝鲜族乡',
    farmingMethod: '绿色',
    sowDate: '2026-04-20',
    quantity: 2000,
    unit: 'kg',
    manager: '朴稻农',
    managerPhone: '13700137003',
    shelfLifeDays: 180,
  })
  addProduct(riceProduct)

  prevHash = '0'
  const riceStages: { stage: ProcessStage; offset: number; operator: string; location: string; photo: string; remarks: string; temp?: number }[] = [
    { stage: '种植', offset: 25, operator: '朴稻农', location: '民乐乡有机稻田区', photo: 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?w=400', remarks: '品种：稻花香2号，插秧完成' },
    { stage: '采收', offset: 0, operator: '许机手', location: '民乐乡有机稻田区', photo: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400', remarks: '机械化收割，水分14.5%' },
    { stage: '检测', offset: 2, operator: '何检验', location: '五常市粮食检测中心', photo: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=400', remarks: '黄曲霉素、重金属检测' },
    { stage: '包装', offset: 5, operator: '吕包装', location: '五常大米加工厂', photo: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400', remarks: '真空包装5kg/袋，共400袋' },
    { stage: '运输', offset: 7, operator: '施司机', location: '货车黑A-12345', photo: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=400', remarks: '专车运输，防潮防雨' },
    { stage: '入库', offset: 10, operator: '仓管张', location: '哈尔滨粮食仓储中心', photo: 'https://images.unsplash.com/photo-1579613832125-5d34a13ffe2a?w=400', remarks: '恒温仓库，通风良好' },
    { stage: '上架', offset: 14, operator: '理货员', location: '大润发哈尔滨店粮油区', photo: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400', remarks: '零售价68元/5kg' },
  ]
  riceStages.forEach(s => {
    const record = createProcessRecord(riceProduct.batchNumber, s.stage, s.offset, '2026-05-15', s.operator, s.location, { photoUrl: s.photo, remarks: s.remarks, temperature: s.temp }, prevHash)
    addProcessRecord(record)
    prevHash = record.hash
  })

  const riceItems: InspectionItem[] = [
    { name: '黄曲霉毒素B1', category: '农残', value: 3, standard: '≤10', unit: 'μg/kg', isQualified: true },
    { name: '镉(Cd)', category: '重金属', value: 0.15, standard: '≤0.2', unit: 'mg/kg', isQualified: true },
    { name: '汞(Hg)', category: '重金属', value: 0.01, standard: '≤0.02', unit: 'mg/kg', isQualified: true },
    { name: '砷(As)', category: '重金属', value: 0.12, standard: '≤0.15', unit: 'mg/kg', isQualified: true },
    { name: '水分', category: '微生物', value: '14.5%', standard: '≤14.5%', unit: '%', isQualified: true },
  ]
  addInspectionReport({
    id: generateId(),
    batchNumber: riceProduct.batchNumber,
    agency: '五常市粮食质量检测中心',
    inspector: '何检验',
    inspectDate: '2026-05-17',
    items: riceItems,
    overallQualified: true,
  })

  // ========== 批次4：黄瓜 - 质检不合格被阻断 ==========
  const cucumberProduct = createSeedProduct({
    category: '黄瓜',
    harvestDate: '2026-06-01',
    farmName: '绿野农场',
    farmAddress: '山东省潍坊市寿光市蔬菜产业园A区',
    farmingMethod: '常规',
    sowDate: '2026-03-20',
    quantity: 600,
    manager: '张建国',
    managerPhone: '13800138001',
    shelfLifeDays: 10,
    isBlocked: true,
    blockReason: '质检不合格',
  })
  addProduct(cucumberProduct)

  prevHash = '0'
  const cucumberStages: { stage: ProcessStage; offset: number; operator: string; location: string; photo: string; remarks: string; temp?: number }[] = [
    { stage: '种植', offset: -73, operator: '张建国', location: '绿野农场B1大棚', photo: 'https://images.unsplash.com/photo-1444858291040-58f749155ef5?w=400', remarks: '常规种植，使用农药防治' },
    { stage: '采收', offset: 0, operator: '李秋收', location: '绿野农场B1大棚', photo: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400', remarks: '采收600kg' },
    { stage: '检测', offset: 0.1, operator: '马质检', location: '农产品检测中心', photo: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400', remarks: '检测多项指标超标，不合格' },
  ]
  cucumberStages.forEach(s => {
    const record = createProcessRecord(cucumberProduct.batchNumber, s.stage, s.offset, '2026-06-01', s.operator, s.location, { photoUrl: s.photo, remarks: s.remarks }, prevHash)
    addProcessRecord(record)
    prevHash = record.hash
  })

  const cucumberItems: InspectionItem[] = [
    { name: '敌敌畏', category: '农残', value: 0.12, standard: '≤0.05', unit: 'mg/kg', isQualified: false },
    { name: '氧乐果', category: '农残', value: 0.08, standard: '≤0.02', unit: 'mg/kg', isQualified: false },
    { name: '铅(Pb)', category: '重金属', value: 0.08, standard: '≤0.1', unit: 'mg/kg', isQualified: true },
    { name: '镉(Cd)', category: '重金属', value: 0.04, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '大肠菌群', category: '微生物', value: 150, standard: '≤100', unit: 'CFU/g', isQualified: false },
  ]
  addInspectionReport({
    id: generateId(),
    batchNumber: cucumberProduct.batchNumber,
    agency: '潍坊市农产品质量检测中心',
    inspector: '马质检',
    inspectDate: '2026-06-01',
    items: cucumberItems,
    overallQualified: false,
  })

  addAlert({
    id: generateId(),
    type: 'quality',
    level: 'danger',
    batchNumber: cucumberProduct.batchNumber,
    title: '质检不合格',
    message: `批次 ${cucumberProduct.batchNumber} 检测不合格，不合格项：敌敌畏、氧乐果、大肠菌群。已阻断流转，不允许进入包装环节。`,
    createdAt: '2026-06-01T10:30:00.000Z',
    isRead: false,
    relatedStage: '检测',
  })

  // ========== 批次5：苹果 - 完整流转链，运输温度异常 ==========
  const appleProduct = createSeedProduct({
    category: '苹果',
    harvestDate: '2026-05-28',
    farmName: '烟台红富士果园',
    farmAddress: '山东省烟台市栖霞市观里镇苹果种植园',
    farmingMethod: '绿色',
    sowDate: '2020-04-10',
    quantity: 1500,
    manager: '林果农',
    managerPhone: '13600136005',
    shelfLifeDays: 90,
  })
  addProduct(appleProduct)

  prevHash = '0'
  const appleStages: { stage: ProcessStage; offset: number; operator: string; location: string; photo: string; remarks: string; temp?: number }[] = [
    { stage: '种植', offset: -2230, operator: '林果农', location: '栖霞观里镇C区果园', photo: 'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=400', remarks: '红富士苹果树，树龄6年' },
    { stage: '采收', offset: 0, operator: '徐采摘', location: '栖霞观里镇C区果园', photo: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400', remarks: '人工采摘，分级筛选80mm以上' },
    { stage: '检测', offset: 0.5, operator: '郭检测', location: '烟台果品检测中心', photo: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=400', remarks: '农残检测合格' },
    { stage: '包装', offset: 1, operator: '高包装', location: '烟台果品包装厂', photo: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?w=400', remarks: '礼盒装12个/盒，共500盒' },
    { stage: '运输', offset: 2, operator: '夏司机', location: '冷链车鲁F-99999', photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400', remarks: '冷链故障2小时，温度超标后恢复', temp: 15 },
    { stage: '入库', offset: 3, operator: '仓管蔡', location: '济南生鲜仓储中心', photo: 'https://images.unsplash.com/photo-1553413077-190dd305871c?w=400', remarks: '已入库，持续观察品质' },
    { stage: '上架', offset: 6, operator: '店员田', location: '沃尔玛济南店水果区', photo: 'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?w=400', remarks: '会员价9.9元/斤' },
  ]
  appleStages.forEach(s => {
    const record = createProcessRecord(appleProduct.batchNumber, s.stage, s.offset, '2026-05-28', s.operator, s.location, { photoUrl: s.photo, remarks: s.remarks, temperature: s.temp }, prevHash)
    addProcessRecord(record)
    prevHash = record.hash
  })

  const appleItems: InspectionItem[] = [
    { name: '敌敌畏', category: '农残', value: 0.02, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '毒死蜱', category: '农残', value: 0.008, standard: '≤0.01', unit: 'mg/kg', isQualified: true },
    { name: '铅(Pb)', category: '重金属', value: 0.06, standard: '≤0.1', unit: 'mg/kg', isQualified: true },
    { name: '镉(Cd)', category: '重金属', value: 0.02, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '菌落总数', category: '微生物', value: 300, standard: '≤1000', unit: 'CFU/g', isQualified: true },
  ]
  addInspectionReport({
    id: generateId(),
    batchNumber: appleProduct.batchNumber,
    agency: '烟台市果品质量检测中心',
    inspector: '郭检测',
    inspectDate: '2026-05-28',
    items: appleItems,
    overallQualified: true,
  })

  addAlert({
    id: generateId(),
    type: 'temperature',
    level: 'warning',
    batchNumber: appleProduct.batchNumber,
    title: '运输温度异常',
    message: `批次 ${appleProduct.batchNumber} 运输温度 15°C 超过标准值 10°C，冷链设备故障导致温度超标约2小时，请关注后续品质。`,
    createdAt: '2026-05-30T06:00:00.000Z',
    isRead: false,
    relatedStage: '运输',
  })

  addAlert({
    id: generateId(),
    type: 'shelfLife',
    level: 'warning',
    batchNumber: strawberryProduct.batchNumber,
    title: '保质期即将到期',
    message: `批次 ${strawberryProduct.batchNumber} (草莓) 还有 5 天到期，请尽快销售。`,
    createdAt: new Date().toISOString(),
    isRead: false,
  })

  // ========== 批次6：黄瓜 - 与批次4同农场同采收日期，形成同源批次组 ==========
  const cucumberProduct2 = createSeedProduct({
    category: '黄瓜',
    harvestDate: '2026-06-01',
    farmName: '绿野农场',
    farmAddress: '山东省潍坊市寿光市蔬菜产业园A区',
    farmingMethod: '绿色',
    sowDate: '2026-03-22',
    quantity: 400,
    manager: '张建国',
    managerPhone: '13800138001',
    shelfLifeDays: 10,
  })
  addProduct(cucumberProduct2)

  prevHash = '0'
  const cucumber2Stages: { stage: ProcessStage; offset: number; operator: string; location: string; photo: string; remarks: string; temp?: number }[] = [
    { stage: '种植', offset: -70, operator: '张建国', location: '绿野农场B2大棚', photo: 'https://images.unsplash.com/photo-1444858291040-58f749155ef5?w=400', remarks: '绿色种植，物理防治' },
    { stage: '采收', offset: 0, operator: '李秋收', location: '绿野农场B2大棚', photo: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400', remarks: '采收400kg' },
    { stage: '检测', offset: 0.1, operator: '王质检', location: '农产品检测中心', photo: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=400', remarks: '检测合格' },
    { stage: '包装', offset: 1, operator: '赵包装', location: '绿野农场包装车间', photo: 'https://images.unsplash.com/photo-1607301406259-dfb4959ee865?w=400', remarks: '5kg/箱，共80箱' },
    { stage: '运输', offset: 2, operator: '刘司机', location: '冷链运输车鲁G-88888', photo: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400', remarks: '冷链运输', temp: 10 },
    { stage: '入库', offset: 3, operator: '仓管陈', location: '潍坊中心冷库B区', photo: 'https://images.unsplash.com/photo-1553413077-190dd305871c?w=400', remarks: '库位B-024' },
    { stage: '上架', offset: 5, operator: '店员孙', location: '银座超市潍坊店蔬果区', photo: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400', remarks: '零售价4.8元/斤' },
  ]
  cucumber2Stages.forEach(s => {
    const record = createProcessRecord(cucumberProduct2.batchNumber, s.stage, s.offset, '2026-06-01', s.operator, s.location, { photoUrl: s.photo, remarks: s.remarks, temperature: s.temp }, prevHash)
    addProcessRecord(record)
    prevHash = record.hash
  })

  const cucumber2Items: InspectionItem[] = [
    { name: '敌敌畏', category: '农残', value: 0.02, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '氧乐果', category: '农残', value: 0.01, standard: '≤0.02', unit: 'mg/kg', isQualified: true },
    { name: '铅(Pb)', category: '重金属', value: 0.06, standard: '≤0.1', unit: 'mg/kg', isQualified: true },
    { name: '镉(Cd)', category: '重金属', value: 0.03, standard: '≤0.05', unit: 'mg/kg', isQualified: true },
    { name: '大肠菌群', category: '微生物', value: 50, standard: '≤100', unit: 'CFU/g', isQualified: true },
  ]
  addInspectionReport({
    id: generateId(),
    batchNumber: cucumberProduct2.batchNumber,
    agency: '潍坊市农产品质量检测中心',
    inspector: '王质检',
    inspectDate: '2026-06-01',
    items: cucumber2Items,
    overallQualified: true,
  })

  // ========== 创建同源批次组 ==========
  const originGroup1 = findOrCreateOriginGroup('绿野农场', '2026-06-01')
  addBatchToOriginGroup(originGroup1.id, cucumberProduct.batchNumber)
  addBatchToOriginGroup(originGroup1.id, cucumberProduct2.batchNumber)
  updateProduct(cucumberProduct.batchNumber, { originGroupId: originGroup1.id })
  updateProduct(cucumberProduct2.batchNumber, { originGroupId: originGroup1.id })

  const originGroup2 = findOrCreateOriginGroup('绿野农场', '2026-05-20')
  addBatchToOriginGroup(originGroup2.id, tomatoProduct.batchNumber)
  updateProduct(tomatoProduct.batchNumber, { originGroupId: originGroup2.id })

  // ========== 草莓批次24小时温度记录（含2条超标） ==========
  const strawberryThreshold = TEMPERATURE_THRESHOLDS['草莓']
  const baseTime = new Date('2026-05-26T00:00:00.000Z')
  const tempData = [
    4.2, 3.8, 3.5, 3.2, 3.0, 3.1, 3.3, 3.5,
    10.5, 3.8, 4.0, 4.2, 4.5, 4.8, 5.0, 5.2,
    5.0, 4.8, 4.5, 4.2, 12.3, 3.8, 3.5, 3.2,
  ]

  for (let i = 0; i < tempData.length; i++) {
    const temp = tempData[i]
    const isAbnormal = temp < strawberryThreshold.min || temp > strawberryThreshold.max
    const record: TemperatureRecord = {
      id: generateId(),
      batchNumber: strawberryProduct.batchNumber,
      timestamp: new Date(baseTime.getTime() + i * 60 * 60 * 1000).toISOString(),
      temperature: temp,
      latitude: 31.95 + Math.random() * 0.1,
      longitude: 118.95 + Math.random() * 0.1,
      deviceId: 'TEMP-SENSOR-001',
      isAbnormal,
    }
    addTemperatureRecord(record)
  }

  if (tempData.some(t => t < strawberryThreshold.min || t > strawberryThreshold.max)) {
    updateProduct(strawberryProduct.batchNumber, { hasColdChainAbnormal: true })
  }
}
