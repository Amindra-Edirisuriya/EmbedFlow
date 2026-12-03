import { z } from 'zod';
import { HARDWARE_PLATFORMS, PROJECT_CATEGORIES, PROJECT_STATUSES } from '@/types';

export const projectSchema = z
  .object({
    name: z.string().trim().min(3, 'Project name must be at least 3 characters').max(120, 'Keep the name under 120 characters'),
    description: z.string().trim().max(2000, 'Description is too long'),
    category: z.enum(PROJECT_CATEGORIES, { message: 'Select a category' }),
    hardwarePlatform: z.enum(HARDWARE_PLATFORMS, { message: 'Select a hardware platform' }),
    microcontroller: z.string().trim().min(2, 'Enter the target microcontroller').max(60),
    status: z.enum(PROJECT_STATUSES),
    progress: z.number({ message: 'Enter a number' }).int().min(0, 'Min 0').max(100, 'Max 100'),
    startDate: z.string(),
    targetDate: z.string(),
    repositoryUrl: z.union([z.literal(''), z.url('Enter a valid URL')]),
  })
  .refine((v) => !v.startDate || !v.targetDate || v.targetDate >= v.startDate, { message: 'Target date must be on or after the start date', path: ['targetDate'] });

export type ProjectFormValues = z.infer<typeof projectSchema>;

/** Suggested MCUs per platform for the datalist. */
export const MCU_SUGGESTIONS: Record<string, string[]> = {
  ESP32: ['ESP32-WROOM-32E', 'ESP32-S3-WROOM-1', 'ESP32-C3-MINI-1', 'ESP32-C6-WROOM-1'],
  Arduino: ['ATmega328P', 'ATmega2560', 'ATmega32U4'],
  STM32: ['STM32F103C8T6', 'STM32F411CEU6', 'STM32G431CBU6'],
  'Raspberry Pi Pico': ['RP2040', 'RP2350'],
  nRF52: ['nRF52832', 'nRF52840'],
  'Custom PCB': [],
};
