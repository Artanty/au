import {
  Directive, ElementRef, Renderer2,
  ViewContainerRef, Input, OnInit, OnDestroy, Injector,
  ComponentRef, EmbeddedViewRef
} from '@angular/core';
import { firstValueFrom, filter } from 'rxjs';
import { WebComponentWrapperComponent } from './web-component-wrapper';
import { GuiResourcesService } from './gui-resources.service';

type FormHTMLElement = HTMLElement & { type: string };

@Directive({
  selector: '[gui]',
  standalone: true,
})
export class GuiDirective implements OnInit, OnDestroy {
  @Input() inputs: Record<string, any> = {};
  @Input() outputs: Record<string, (event: any) => void> = {};

  private element!: FormHTMLElement;
  private componentRef: ComponentRef<WebComponentWrapperComponent> | null = null;
  private placeholderElement: HTMLElement | null = null;
  private isDestroyed = false;

  constructor(
    private el: ElementRef,
    private renderer: Renderer2,
    private viewContainerRef: ViewContainerRef,
    private injector: Injector,
    private resourcesService: GuiResourcesService,
  ) {}

  async ngOnInit() {
    this.element = this.el.nativeElement;

    try {
      await firstValueFrom(this.resourcesService.ready$.pipe(filter(v => v === true)));
      const elementKey = this.resourcesService.getBuildCustomElName()(this.element);
      const customElementName = await this.resolveElement(elementKey);

      if (this.isDestroyed) return;

      this.hideOriginal();
      this.clearError();

      this.viewContainerRef.clear();

      this.componentRef = this.viewContainerRef.createComponent(
        WebComponentWrapperComponent,
        {
          injector: this.injector,
          index: this.viewContainerRef.length
        }
      );

      const instance = this.componentRef.instance;
      instance.componentName = customElementName;
      instance.inputs = {
        ...this.inputs,
        type: this.inputs['type'] ?? this.element.type
      };
      instance.outputs = this.outputs;

      this.componentRef.changeDetectorRef.detectChanges();

    } catch (error) {
      console.warn(`Failed to render web component for ${this.element?.tagName}:`, error);
      this.renderer.removeStyle(this.element, 'display');
      this.renderer.removeAttribute(this.element, 'aria-hidden');
    }
  }

  private async resolveElement(elementKey: string): Promise<string> {
    const map = this.resourcesService.getElementsMap();
    const customElementName = map[elementKey];
    if (!customElementName) {
      throw new Error(`Unknown element: ${elementKey}`);
    }

    await this.resourcesService.getWaitFor()(customElementName);
    return customElementName;
  }

  private hideOriginal() {
    this.renderer.setStyle(this.element, 'display', 'none');
    this.renderer.setAttribute(this.element, 'aria-hidden', 'true');
  }

  private clearError() {
    if (this.placeholderElement?.parentNode) {
      this.renderer.removeChild(this.placeholderElement.parentNode, this.placeholderElement);
      this.placeholderElement = null;
    }
  }

  ngOnDestroy() {
    this.isDestroyed = true;

    if (this.componentRef) {
      this.componentRef.destroy();
      this.componentRef = null;
    }

    this.clearError();

    if (this.element) {
      this.renderer.removeStyle(this.element, 'display');
      this.renderer.removeAttribute(this.element, 'aria-hidden');
    }
  }
}