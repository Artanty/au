import {
  Directive, ElementRef, Renderer2,
  ViewContainerRef, Input, OnInit, OnDestroy, Injector,
  ComponentRef,
  Inject,
} from '@angular/core';
import { firstValueFrom, filter, Observable, take } from 'rxjs';
import { WebComponentWrapperComponent } from './web-component-wrapper';
import { BusEvent, EVENT_BUS_LISTENER, EVENT_BUS_PUSHER, HOST_NAME } from 'typlib';

@Directive({
  selector: '[gui]',
  standalone: true,
})
export class GuiDirective implements OnInit, OnDestroy {
  @Input() inputs: Record<string, any> = {};
  @Input() outputs: Record<string, (event: any) => void> = {};

  private componentRef: ComponentRef<WebComponentWrapperComponent> | null = null;

  constructor(
    private el: ElementRef,
    private renderer: Renderer2,
    private viewContainerRef: ViewContainerRef,
    private injector: Injector,
    @Inject(EVENT_BUS_PUSHER) private pusher: (e: BusEvent) => void,
    @Inject(EVENT_BUS_LISTENER) private listener$: Observable<BusEvent>,
    @Inject(HOST_NAME) private hostName: string,
  ) {}

  ngOnInit() {
    this.hideOriginal();

    const element = this.el.nativeElement;
    const busEventId = crypto.randomUUID();

    firstValueFrom(
      this.listener$.pipe(
        filter((e: BusEvent) => e.event === 'GUI_ELEMENT_READY' && e.payload?.busEventId === busEventId),
        take(1)
      )
    ).then((res) => {
      this.render(res.payload.customElementName);
    }).catch(() => {});

    this.pusher({
      from: `${process.env['PROJECT_ID']}@${process.env['NAMESPACE']}`,
      to: this.hostName,
      event: 'ASK_GUI_ELEMENT',
      payload: {
        busEventId,
        tag: element.tagName,
        type: element.type,
        typeAttr: element.getAttribute('type'),
        id: element.getAttribute('id'),
      }
    });
  }

  private render(customElementName: string) {
    this.viewContainerRef.clear();

    this.componentRef = this.viewContainerRef.createComponent(
      WebComponentWrapperComponent,
      { injector: this.injector }
    );

    const instance = this.componentRef.instance;
    instance.componentName = customElementName;
    instance.inputs = { ...this.inputs, type: this.inputs['type'] ?? this.el.nativeElement.type };
    instance.outputs = this.outputs;

    this.componentRef.changeDetectorRef.detectChanges();
  }

  private hideOriginal() {
    this.renderer.setStyle(this.el.nativeElement, 'display', 'none');
    this.renderer.setAttribute(this.el.nativeElement, 'aria-hidden', 'true');
  }

  ngOnDestroy() {
    if (this.componentRef) {
      this.componentRef.destroy();
      this.componentRef = null;
    }
  }
}
