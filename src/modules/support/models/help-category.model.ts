import mongoose, { Schema, Document } from 'mongoose';

export type HelpCategoryStatus = 'ACTIVE' | 'INACTIVE';

export interface IHelpCategory extends Document {
  name: string;
  slug: string;
  description: string;
  icon: string;
  displayOrder: number;
  status: HelpCategoryStatus;
  createdAt: Date;
  updatedAt: Date;
}

const helpCategorySchema = new Schema<IHelpCategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', maxlength: 500 },
    icon: { type: String, default: 'HelpCircle' },
    displayOrder: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
  },
  { timestamps: true }
);

helpCategorySchema.index({ status: 1, displayOrder: 1 });

export const HelpCategoryModel = mongoose.model<IHelpCategory>(
  'HelpCategory',
  helpCategorySchema,
  'HelpCategories'
);

export default HelpCategoryModel;
