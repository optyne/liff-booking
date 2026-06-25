import {
  BadRequestException,
  Controller,
  Module,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { join, extname } from 'path';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { CurrentTenant } from '../common/decorators';

export const UPLOAD_ROOT = join(process.cwd(), 'uploads');

const storage = diskStorage({
  destination: (req: any, _file, cb) => {
    // 依租戶分目錄(req.tenantId 由 AdminAuthGuard 注入)
    const dir = join(UPLOAD_ROOT, req.tenantId || 'common');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${extname(file.originalname)}`);
  },
});

const ALLOWED = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf'];

// 服務圖片 / Banner / 發票檔上傳。回傳可公開存取的 URL。
@Controller('admin/upload')
@UseGuards(AdminAuthGuard)
class UploadController {
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage,
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (_req, file, cb) => {
        const ok = ALLOWED.includes(extname(file.originalname).toLowerCase());
        cb(ok ? null : new BadRequestException('不支援的檔案類型'), ok);
      },
    }),
  )
  upload(@UploadedFile() file: any, @CurrentTenant() tenantId: string) {
    if (!file) throw new BadRequestException('未收到檔案');
    return { url: `/uploads/${tenantId}/${file.filename}`, filename: file.filename, size: file.size };
  }
}

@Module({ controllers: [UploadController] })
export class UploadModule {}
