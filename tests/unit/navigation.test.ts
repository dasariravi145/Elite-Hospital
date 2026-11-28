import { describe, expect, it } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  DESKTOP_PRIMARY_NAV,
  FOOTER_EXPLORE_LINKS,
  FOOTER_LEGAL_LINKS,
  FOOTER_PATIENT_ASSISTANCE_LINKS,
  LAYOUT_FEATURE_FLAGS,
  PATIENT_GUIDE_NAV_ITEMS,
  TREATMENT_NAV_GROUPS,
  isPathActive,
  isRouteAvailable,
} from '@/config/navigation';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { TREATMENTS_AND_SERVICES_REGISTRY } from '@/content/treatments';

describe('Navigation configuration & route integrity', () => {
  it('defines the 7 core desktop header navigation items in correct order', () => {
    expect(DESKTOP_PRIMARY_NAV.map((item) => item.label.en)).toEqual([
      'Home',
      'About',
      'Specialities',
      'Doctors',
      'Treatments',
      'Patient Guide',
      'Contact',
    ]);
  });

  it('keeps all 8 specialities, 8 listed procedures, and 2 services aligned across menus', () => {
    expect(SPECIALITIES_REGISTRY).toHaveLength(8);
    const treatmentNavItems = TREATMENT_NAV_GROUPS.flatMap((group) => group.items);
    expect(treatmentNavItems).toHaveLength(TREATMENTS_AND_SERVICES_REGISTRY.length);
    expect(PATIENT_GUIDE_NAV_ITEMS).toHaveLength(8);
  });

  it('includes required footer explore, patient assistance, and legal groups', () => {
    expect(FOOTER_EXPLORE_LINKS.map((item) => item.label.en)).toEqual([
      'About Elite Hospital',
      'Our Specialities',
      'Find a Doctor',
      'Treatments',
      'Hospital Facilities',
      'Contact',
    ]);

    expect(FOOTER_PATIENT_ASSISTANCE_LINKS.map((item) => item.label.en)).toEqual([
      'Book an Appointment',
      'Appointment Status',
      'Patient Guide',
      'Insurance Enquiries',
      'Frequently Asked Questions',
    ]);

    expect(FOOTER_LEGAL_LINKS.map((item) => item.label.en)).toEqual([
      'Privacy Policy',
      'Terms of Use',
    ]);
  });

  it('detects active routes accurately on segment boundaries', () => {
    expect(isPathActive('/', '/')).toBe(true);
    expect(isPathActive('/specialities', '/')).toBe(false);
    expect(isPathActive('/specialities', '/specialities')).toBe(true);
    expect(isPathActive('/specialities/orthopaedics', '/specialities')).toBe(true);
    expect(isPathActive('/about-us', '/about')).toBe(false);
  });

  it('marks implemented public routes active and unimplemented public routes scheduled', () => {
    expect(isRouteAvailable('home')).toBe(true);
    expect(isRouteAvailable('specialities')).toBe(true);
    expect(isRouteAvailable('doctors')).toBe(true);
    expect(isRouteAvailable('doctorDetail')).toBe(true);
    expect(isRouteAvailable('treatments')).toBe(true);
    expect(isRouteAvailable('treatmentDetail')).toBe(true);
    expect(isRouteAvailable('emergency')).toBe(true);
    expect(isRouteAvailable('healthCheckups')).toBe(true);
    expect(isRouteAvailable('patientGuide')).toBe(true);
    expect(isRouteAvailable('admission')).toBe(true);
    expect(isRouteAvailable('insurance')).toBe(true);
    expect(isRouteAvailable('patientExperiences')).toBe(true);
    expect(isRouteAvailable('healthLibrary')).toBe(true);
    expect(isRouteAvailable('healthLibraryArticle')).toBe(true);
    expect(isRouteAvailable('onlineConsultation')).toBe(true);
    expect(isRouteAvailable('contact')).toBe(true);
    expect(isRouteAvailable('faq')).toBe(true);
    expect(isRouteAvailable('careers')).toBe(true);
    expect(isRouteAvailable('accessibility')).toBe(true);
    expect(isRouteAvailable('privacy')).toBe(true);
    expect(isRouteAvailable('terms')).toBe(true);
    expect(isRouteAvailable('admin')).toBe(true);
    expect(isRouteAvailable('appointments')).toBe(true);
    expect(isRouteAvailable('appointmentStatus')).toBe(true);
    expect(LAYOUT_FEATURE_FLAGS.enableChatbotLauncher).toBe(true);
  });

  it('maintains central Tirupati hospital telephone and directions links', () => {
    expect(HOSPITAL_CONFIG.contact.telHref).toBe('tel:+917799810077');
    expect(HOSPITAL_CONFIG.address.directionsUrl).toContain('Tirupati');
    expect(HOSPITAL_CONFIG.brandAsset.logoSrc).toBeNull();
  });
});
