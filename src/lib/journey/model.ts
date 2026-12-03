import { z } from 'zod';
export const days = ['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
export const shortDays = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const rowSchema = z.object({ day:z.number().int().min(0).max(6), off:z.boolean(), start:time, end:time, breakStart:time, breakMinutes:z.number().int().min(0).max(240), holiday:z.boolean() });
export const plannerSchema = z.object({
 company:z.string().max(160), cnpj:z.string().max(20), cnae:z.string().max(20), city:z.string().max(100), state:z.string().max(2), activity:z.string().max(160), responsible:z.string().max(120), email:z.string().max(160), phone:z.string().max(30),
 employee:z.string().max(120), role:z.string().max(100), admission:z.string().max(10), salary:z.string().max(20), regime:z.string().max(60), hours:z.number().min(1).max(80), workCity:z.string().max(100), category:z.string().max(120), employees:z.string().max(10),
 businessDays:z.array(z.number().int().min(0).max(6)), opening:time, closing:time, lunchOpen:z.boolean(), continuous:z.boolean(), coverage:z.boolean(), dailyBusiness:z.array(z.object({day:z.number(),open:time,close:time})).length(7),
 restDays:z.array(z.number().int().min(0).max(6)).length(2), start:time, breakMinutes:z.number().int().min(0).max(240), breakStart:time, restMode:z.string().max(30), employerUnion:z.string().max(120), workerUnion:z.string().max(120), rows:z.array(rowSchema).length(7)
}).refine(v => new Set(v.rows.map(r=>r.day)).size===7 && new Set(v.restDays).size===2,'Dias duplicados');
export type Planner = z.infer<typeof plannerSchema>;
export type ScheduleRow = z.infer<typeof rowSchema>;
export const initialPlanner:Planner = {
 company:'',cnpj:'',cnae:'',city:'',state:'',activity:'',responsible:'',email:'',phone:'',employee:'',role:'',admission:'',salary:'',regime:'CLT',hours:44,workCity:'',category:'',employees:'',
 businessDays:[0,1,2,3,4],opening:'08:00',closing:'18:00',lunchOpen:true,continuous:true,coverage:false,dailyBusiness:Array.from({length:7},(_,day)=>({day,open:'08:00',close:'18:00'})),
 restDays:[5,6],start:'08:00',breakMinutes:60,breakStart:'12:00',restMode:'weekend',employerUnion:'',workerUnion:'',rows:[]
};
