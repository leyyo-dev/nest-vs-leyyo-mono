import { Metadata } from '@grpc/grpc-js';
import { HttpService } from '@nestjs/axios';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { ShopStore } from './shop-store.ts';

/**
 * What leaves the service with the context of the running call. nestjs-cls keeps a context and
 * sends none, so the application writes it: once for every HTTP call (an Axios interceptor), and
 * as headers or metadata where an event, a job or a gRPC call is made.
 */
@Injectable()
export class OutgoingContext implements OnModuleInit {
  constructor(
    private readonly cls: ClsService<ShopStore>,
    private readonly http: HttpService,
  ) {}

  /** Adds the headers to every call of the HTTP client. */
  onModuleInit(): void {
    this.http.axiosRef.interceptors.request.use((config) => {
      for (const [name, value] of Object.entries(this.headers())) {
        config.headers.set(name, value);
      }
      return config;
    });
  }

  /** The headers of an HTTP call, an event or a job. */
  headers(): Record<string, string> {
    const language = this.cls.get('language');
    return {
      'correlation-id': this.cls.getId(),
      ...(language === undefined ? {} : { 'accept-language': language }),
    };
  }

  /** The metadata of a gRPC call. */
  metadata(): Metadata {
    const metadata = new Metadata();
    for (const [name, value] of Object.entries(this.headers())) {
      metadata.set(name, value);
    }
    return metadata;
  }
}
