import { generic, Inject, Input, Output } from '@leyyo/core';
import { Get, Post } from '@leyyo/common-http';
import { Public } from '@leyyo/security';
import { Controller } from '@leyyo/server';
import { BikeDto } from './bike.dto.ts';
import { ImportReceiptDto } from './import-receipt.dto.ts';
import { PageDto } from './page.dto.ts';
import { ShopStock, type StockBike, type StockPage } from './shop-stock.ts';

/** The bikes of the web shop, listed and imported as pages. */
@Controller({ path: '/bikes' })
@Public()
export class BikesController {
  @Inject(ShopStock)
  private accessor _stock!: ShopStock;

  /** A page of bikes; the handler returns the stock records as they are, `costCents` included. */
  @Get()
  @Output('velo.shop.Page<velo.shop.Bike>')
  list(): StockPage<StockBike> {
    return this._stock.pageOf(this._stock.bikes);
  }

  /** Takes a page of bikes from another shop. */
  @Post('/import')
  @Input(generic(PageDto, BikeDto))
  @Output(ImportReceiptDto)
  import(input: PageDto<BikeDto>): ImportReceiptDto {
    const declared = new Set(['id', 'name', 'gears', 'priceCents']);
    const receipt = new ImportReceiptDto();
    receipt.imported = input.items.length;
    receipt.names = input.items.map((i) => i.name);
    receipt.extraKeys = [...new Set(input.items.flatMap((i) => Object.keys(i)))].filter(
      (k) => !declared.has(k),
    );
    return receipt;
  }
}
