import { Injectable, Inject } from '@angular/core';
import { BehaviorSubject, Observable, filter, take } from 'rxjs';
import { BusEvent, EVENT_BUS_LISTENER, EVENT_BUS_PUSHER, HOST_NAME } from 'typlib';

@Injectable()
export class GuiResourcesService {
  ready$ = new BehaviorSubject<boolean>(false);
  private elementsMap: Record<string, string> = {};
  private buildCustomElNameFn: ((el: HTMLElement & { type: string }) => string) | null = null;
  private waitForFn: ((tag: string) => Promise<void>) | null = null;

  constructor(
    @Inject(EVENT_BUS_PUSHER) private pusher: (e: BusEvent) => void,
    @Inject(EVENT_BUS_LISTENER) private listener$: Observable<BusEvent>,
    @Inject(HOST_NAME) private hostName: string,
  ) {
    this.fetchResources();
  }

  private fetchResources() {
    const busEventId = crypto.randomUUID();

    this.listener$.pipe(
      filter((e: BusEvent) => e.event === 'REMOTE_RESOURCE' && e.payload?.busEventId === busEventId),
      take(1)
    ).subscribe((res: BusEvent) => {
      const exp = res.payload.resource;
      if (exp?.ElementsMap && exp?.buildCustomElName && exp?.waitForWebComponent) {
        this.elementsMap = exp.ElementsMap;
        this.buildCustomElNameFn = exp.buildCustomElName;
        this.waitForFn = exp.waitForWebComponent;
        this.ready$.next(true);
      } else {
        setTimeout(() => this.fetchResources(), 200);
      }
    });

    this.pusher({
      from: `${process.env['PROJECT_ID']}@${process.env['NAMESPACE']}`,
      to: this.hostName,
      event: 'ASK_REMOTE_RESOURCE',
      payload: { resourceName: 'GuiUtils', busEventId }
    });
  }

  getElementsMap(): Record<string, string> { return this.elementsMap; }
  getBuildCustomElName(): (el: HTMLElement & { type: string }) => string { return this.buildCustomElNameFn!; }
  getWaitFor(): (tag: string) => Promise<void> { return this.waitForFn!; }
}
