import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Get,
  Post,
  SerializeOptions,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { ApiPaginatedResponse } from './api-paginated-response.ts';
import { BikeDto } from './bike.dto.ts';
import { GenericPageDto } from './generic-page.dto.ts';
import { receiptOf, type ImportReceipt } from './import-receipt.ts';
import { BikePageDto, PaginatedDto } from './paginated.dto.ts';
import { ShopStock, type StockBike, type StockPage } from './shop-stock.ts';

/** The bikes of the web shop, listed and imported as pages. */
@Controller('bikes')
export class BikesController {
  constructor(private readonly _stock: ShopStock) {}

  /** A page of bikes, documented by the named page class; the stock records as they are. */
  @Get()
  @ApiOkResponse({ type: BikePageDto })
  list(): StockPage<StockBike> {
    return this._page();
  }

  /** The same page, documented by the factory's class used in place. */
  @Get('inline')
  @ApiOkResponse({ type: PaginatedDto(BikeDto) })
  inline(): StockPage<StockBike> {
    return this._page();
  }

  /** The same page, documented with the generic-answer recipe of the documentation. */
  @Get('recipe')
  @ApiPaginatedResponse(BikeDto)
  recipe(): StockPage<StockBike> {
    return this._page();
  }

  /** The same page through the serializer, told the class of the answer. */
  @Get('serialized')
  @UseInterceptors(ClassSerializerInterceptor)
  @SerializeOptions({ type: BikePageDto })
  serialized(): StockPage<StockBike> {
    return this._page();
  }

  /** The same page through the serializer, keeping only what the classes expose. */
  @Get('exposed')
  @UseInterceptors(ClassSerializerInterceptor)
  @SerializeOptions({ type: BikePageDto, excludeExtraneousValues: true })
  exposed(): StockPage<StockBike> {
    return this._page();
  }

  /** Takes a page of bikes from another shop: the body is the factory's named class. */
  @Post('import')
  import(@Body() page: BikePageDto): ImportReceipt {
    return receiptOf(page.items);
  }

  /** The same import with the body typed as the generic class. */
  @Post('import-generic')
  importGeneric(@Body() page: GenericPageDto<BikeDto>): ImportReceipt {
    return receiptOf(page.items);
  }

  private _page(): StockPage<StockBike> {
    return this._stock.pageOf(this._stock.bikes);
  }
}
